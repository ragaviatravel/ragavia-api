import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as fs from 'fs';
import * as path from 'path';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { MasterService } from './master.service';

import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateCountryDto, UpdateCountryDto } from './dto/country.dto';
import { CreateStateDto, UpdateStateDto } from './dto/state.dto';
import { CreateCityDto, UpdateCityDto } from './dto/city.dto';
import { CreateDestinationDto, UpdateDestinationDto } from './dto/destination.dto';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { RoleType } from '../../common/database';

@ApiTags('Master Data Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN)
@Permissions('MANAGE_SETTINGS')
@Controller({ path: 'master', version: '1' })
export class MasterController {
  constructor(private masterService: MasterService) {}

  // ================= GENERAL UPLOAD =================
  @Post('upload')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload master asset (category, country, state, city cover or gallery)' })
  async uploadMasterAsset(
    @UploadedFile() file: any,
    @Body('slug') slug: string,
    @Body('folder') folder: string,
    @Body('type') type?: string,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    const folderName = folder || 'general';
    const subFolder = slug ? slug.toLowerCase().replace(/[^a-z0-9-]+/g, '-') : 'assets';
    
    const fileExt = path.extname(file.originalname).toLowerCase();
    if (!['.jpg', '.jpeg', '.png', '.webp'].includes(fileExt)) {
      throw new BadRequestException('Only JPG, JPEG, PNG, and WEBP files are supported');
    }

    let filename = file.originalname;
    if (type === 'cover') {
      filename = `cover${fileExt}`;
    } else {
      const rand = Math.floor(1000 + Math.random() * 9000);
      filename = `media-${Date.now()}-${rand}${fileExt}`;
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (supabaseUrl && supabaseKey) {
      const bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'ragavia-assets';
      const filePathInBucket = `${folderName}/${subFolder}/${filename}`;
      
      const { createClient } = require('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseKey);
      
      const { error } = await supabase.storage
        .from(bucketName)
        .upload(filePathInBucket, file.buffer, {
          contentType: file.mimetype || 'image/jpeg',
          upsert: true,
        });
        
      if (error) {
        throw new BadRequestException(`Supabase upload failed: ${error.message}`);
      }
      
      const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucketName}/${filePathInBucket}`;
      return {
        url: publicUrl,
        filename,
      };
    } else {
      const uploadDir = path.join(process.cwd(), 'uploads', folderName, subFolder);
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const filePath = path.join(uploadDir, filename);
      fs.writeFileSync(filePath, file.buffer);

      const publicUrl = `/uploads/${folderName}/${subFolder}/${filename}`;
      return {
        url: publicUrl,
        filename,
      };
    }
  }

  // ================= DEPENDENCY CHECK =================
  @Get('dependencies/:type/:id')
  @ApiOperation({ summary: 'Check dependent record counts before deletion' })
  async getDependencies(
    @Param('type') type: 'category' | 'country' | 'state' | 'city',
    @Param('id') id: string
  ) {
    return this.masterService.checkDependencies(type, id);
  }

  // ================= CATEGORIES =================
  @Get('categories')
  @ApiOperation({ summary: 'List and filter package categories' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  async getCategories(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc'
  ) {
    return this.masterService.listCategories({
      page,
      limit,
      search,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      status,
      sortBy,
      sortOrder,
    });
  }

  @Get('categories/export')
  @ApiOperation({ summary: 'Export categories as raw list' })
  async exportCategories(
    @Query('search') search?: string,
    @Query('status') status?: string
  ) {
    const list = await this.masterService.listCategories({
      page: 1,
      limit: 1000,
      search,
      status,
    });
    return list.data;
  }

  @Get('categories/:id')
  @ApiOperation({ summary: 'Get a single package category details' })
  async getCategory(@Param('id') id: string) {
    return this.masterService.getCategoryById(id);
  }

  @Post('categories')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new package category' })
  async createCategory(@Body() dto: CreateCategoryDto) {
    return this.masterService.createCategory(dto);
  }

  @Put('categories/:id')
  @ApiOperation({ summary: 'Update an existing package category' })
  async updateCategory(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.masterService.updateCategory(id, dto);
  }

  @Delete('categories/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete a category' })
  async deleteCategory(@Param('id') id: string) {
    await this.masterService.deleteCategory(id);
    return { message: 'Category successfully deleted' };
  }

  @Post('categories/bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk delete categories' })
  async bulkDeleteCategories(@Body('ids') ids: string[]) {
    await this.masterService.bulkDeleteCategories(ids);
    return { message: 'Categories successfully deleted' };
  }

  @Post('categories/bulk-status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk update status of categories' })
  async bulkStatusCategories(
    @Body('ids') ids: string[],
    @Body('status') status: string
  ) {
    await this.masterService.bulkStatusCategories(ids, status);
    return { message: 'Category statuses successfully updated' };
  }

  // ================= COUNTRIES =================
  @Get('countries')
  @ApiOperation({ summary: 'List and filter countries' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  async getCountries(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc'
  ) {
    return this.masterService.listCountries({
      page,
      limit,
      search,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      status,
      sortBy,
      sortOrder,
    });
  }

  @Get('countries/export')
  @ApiOperation({ summary: 'Export countries list' })
  async exportCountries(
    @Query('search') search?: string,
    @Query('status') status?: string
  ) {
    const list = await this.masterService.listCountries({
      page: 1,
      limit: 1000,
      search,
      status,
    });
    return list.data;
  }

  @Get('countries/:id')
  @ApiOperation({ summary: 'Get a single country details' })
  async getCountry(@Param('id') id: string) {
    return this.masterService.getCountryById(id);
  }

  @Post('countries')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new country' })
  async createCountry(@Body() dto: CreateCountryDto) {
    return this.masterService.createCountry(dto);
  }

  @Put('countries/:id')
  @ApiOperation({ summary: 'Update an existing country' })
  async updateCountry(@Param('id') id: string, @Body() dto: UpdateCountryDto) {
    return this.masterService.updateCountry(id, dto);
  }

  @Delete('countries/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete a country' })
  async deleteCountry(@Param('id') id: string) {
    await this.masterService.deleteCountry(id);
    return { message: 'Country successfully deleted' };
  }

  @Post('countries/bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk delete countries' })
  async bulkDeleteCountries(@Body('ids') ids: string[]) {
    await this.masterService.bulkDeleteCountries(ids);
    return { message: 'Countries successfully deleted' };
  }

  @Post('countries/bulk-status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk update status of countries' })
  async bulkStatusCountries(
    @Body('ids') ids: string[],
    @Body('status') status: string
  ) {
    await this.masterService.bulkStatusCountries(ids, status);
    return { message: 'Country statuses successfully updated' };
  }

  // ================= STATES =================
  @Get('states')
  @ApiOperation({ summary: 'List and filter states / regions' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'countryId', required: false })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  async getStates(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('countryId') countryId?: string,
    @Query('isActive') isActive?: string,
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc'
  ) {
    return this.masterService.listStates({
      page,
      limit,
      search,
      countryId,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      status,
      sortBy,
      sortOrder,
    });
  }

  @Get('states/export')
  @ApiOperation({ summary: 'Export states list' })
  async exportStates(
    @Query('search') search?: string,
    @Query('countryId') countryId?: string,
    @Query('status') status?: string
  ) {
    const list = await this.masterService.listStates({
      page: 1,
      limit: 1000,
      search,
      countryId,
      status,
    });
    return list.data;
  }

  @Get('states/:id')
  @ApiOperation({ summary: 'Get state details' })
  async getState(@Param('id') id: string) {
    return this.masterService.getStateById(id);
  }

  @Post('states')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new state / region under a country' })
  async createState(@Body() dto: CreateStateDto) {
    return this.masterService.createState(dto);
  }

  @Put('states/:id')
  @ApiOperation({ summary: 'Update state details' })
  async updateState(@Param('id') id: string, @Body() dto: UpdateStateDto) {
    return this.masterService.updateState(id, dto);
  }

  @Delete('states/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete a state' })
  async deleteState(@Param('id') id: string) {
    await this.masterService.deleteState(id);
    return { message: 'State successfully deleted' };
  }

  @Post('states/bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk delete states' })
  async bulkDeleteStates(@Body('ids') ids: string[]) {
    await this.masterService.bulkDeleteStates(ids);
    return { message: 'States successfully deleted' };
  }

  @Post('states/bulk-status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk update status of states' })
  async bulkStatusStates(
    @Body('ids') ids: string[],
    @Body('status') status: string
  ) {
    await this.masterService.bulkStatusStates(ids, status);
    return { message: 'State statuses successfully updated' };
  }

  // ================= CITIES =================
  @Get('cities')
  @ApiOperation({ summary: 'List and filter cities' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'countryId', required: false })
  @ApiQuery({ name: 'stateId', required: false })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  async getCities(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('countryId') countryId?: string,
    @Query('stateId') stateId?: string,
    @Query('isActive') isActive?: string,
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc'
  ) {
    return this.masterService.listCities({
      page,
      limit,
      search,
      countryId,
      stateId,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      status,
      sortBy,
      sortOrder,
    });
  }

  @Get('cities/export')
  @ApiOperation({ summary: 'Export cities list' })
  async exportCities(
    @Query('search') search?: string,
    @Query('countryId') countryId?: string,
    @Query('stateId') stateId?: string,
    @Query('status') status?: string
  ) {
    const list = await this.masterService.listCities({
      page: 1,
      limit: 1000,
      search,
      countryId,
      stateId,
      status,
    });
    return list.data;
  }

  @Get('cities/:id')
  @ApiOperation({ summary: 'Get city details' })
  async getCity(@Param('id') id: string) {
    return this.masterService.getCityById(id);
  }

  @Post('cities')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new city under a state' })
  async createCity(@Body() dto: CreateCityDto) {
    return this.masterService.createCity(dto);
  }

  @Put('cities/:id')
  @ApiOperation({ summary: 'Update city details' })
  async updateCity(@Param('id') id: string, @Body() dto: UpdateCityDto) {
    return this.masterService.updateCity(id, dto);
  }

  @Delete('cities/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete a city' })
  async deleteCity(@Param('id') id: string) {
    await this.masterService.deleteCity(id);
    return { message: 'City successfully deleted' };
  }

  @Post('cities/bulk-delete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk delete cities' })
  async bulkDeleteCities(@Body('ids') ids: string[]) {
    await this.masterService.bulkDeleteCities(ids);
    return { message: 'Cities successfully deleted' };
  }

  @Post('cities/bulk-status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk update status of cities' })
  async bulkStatusCities(
    @Body('ids') ids: string[],
    @Body('status') status: string
  ) {
    await this.masterService.bulkStatusCities(ids, status);
    return { message: 'City statuses successfully updated' };
  }

  // ================= DESTINATIONS =================
  @Get('destinations')
  @Permissions('VIEW_PACKAGES')
  @ApiOperation({ summary: 'List and filter destinations' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'countryId', required: false })
  @ApiQuery({ name: 'stateId', required: false })
  @ApiQuery({ name: 'cityId', required: false })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  async getDestinations(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('countryId') countryId?: string,
    @Query('stateId') stateId?: string,
    @Query('cityId') cityId?: string,
    @Query('isActive') isActive?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc'
  ) {
    return this.masterService.listDestinations({
      page,
      limit,
      search,
      countryId,
      stateId,
      cityId,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      sortBy,
      sortOrder,
    });
  }

  @Post('destinations/upload')
  @HttpCode(HttpStatus.OK)
  @Permissions('MANAGE_PACKAGES')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload destination media (cover or gallery image)' })
  async uploadMedia(
    @UploadedFile() file: any,
    @Body('slug') slug: string,
    @Body('type') type?: string,
  ) {
    return this.uploadMasterAsset(file, slug, 'destinations', type);
  }

  @Get('destinations/:id')
  @Permissions('VIEW_PACKAGES')
  @ApiOperation({ summary: 'Get destination details' })
  async getDestination(@Param('id') id: string) {
    return this.masterService.getDestinationById(id);
  }

  @Post('destinations')
  @Permissions('MANAGE_PACKAGES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new travel destination' })
  async createDestination(@Body() dto: CreateDestinationDto) {
    return this.masterService.createDestination(dto);
  }

  @Put('destinations/:id')
  @Permissions('MANAGE_PACKAGES')
  @ApiOperation({ summary: 'Update destination details' })
  async updateDestination(@Param('id') id: string, @Body() dto: UpdateDestinationDto) {
    return this.masterService.updateDestination(id, dto);
  }

  @Delete('destinations/:id')
  @Permissions('MANAGE_PACKAGES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete a destination' })
  async deleteDestination(@Param('id') id: string) {
    await this.masterService.deleteDestination(id);
    return { message: 'Destination successfully deleted' };
  }
}
