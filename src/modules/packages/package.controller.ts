import {
  Controller, Get, Post, Put, Delete, Param, Body, Query,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { PackageService } from './package.service';
import { CreatePackageDto } from './dto/create-package.dto';
import {
  UpdatePackageDto,
  UpsertPricingDto,
  CreateAvailabilityDto,
  UpdateAvailabilityDto,
  AddImageDto,
} from './dto/update-package.dto';
import { CreateCategoryDto } from '../master/dto/category.dto';
import { CreateCountryDto } from '../master/dto/country.dto';
import { CreateCityDto } from '../master/dto/city.dto';
import { CreateDestinationDto } from '../master/dto/destination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { RoleType, PackageStatus } from '../../common/database';

// ========================= PUBLIC PACKAGE BROWSING =========================

@ApiTags('Packages - Public')
@Controller({ path: 'packages', version: '1' })
export class PublicPackageController {
  constructor(private packageService: PackageService) {}

  @Get()
  @ApiOperation({ summary: 'Browse published travel packages with filters and pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'destinationId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'isFeatured', required: false, type: Boolean })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  async listPublished(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('categoryId') categoryId?: string,
    @Query('destinationId') destinationId?: string,
    @Query('search') search?: string,
    @Query('isFeatured') isFeatured?: boolean,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.packageService.listPackages({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      categoryId,
      destinationId,
      status: PackageStatus.PUBLISHED,
      isFeatured: isFeatured !== undefined ? String(isFeatured) === 'true' : undefined,
      search,
      sortBy,
      sortOrder,
    });
  }

  @Get('categories')
  @ApiOperation({ summary: 'List all active package categories' })
  async listCategories() {
    return this.packageService.listCategories(true);
  }

  @Get('countries')
  @ApiOperation({ summary: 'List all countries with cities' })
  async listCountries() {
    return this.packageService.listCountries();
  }

  @Get('countries/:countryId/cities')
  @ApiOperation({ summary: 'List cities in a country' })
  async listCities(@Param('countryId') countryId: string) {
    return this.packageService.listCities(countryId);
  }

  @Get('destinations')
  @ApiOperation({ summary: 'List available travel destinations' })
  @ApiQuery({ name: 'countryId', required: false })
  @ApiQuery({ name: 'cityId', required: false })
  @ApiQuery({ name: 'search', required: false })
  async listDestinations(
    @Query('countryId') countryId?: string,
    @Query('cityId') cityId?: string,
    @Query('search') search?: string,
  ) {
    return this.packageService.listDestinations({ countryId, cityId, search });
  }

  @Get('destinations/:id')
  @ApiOperation({ summary: 'Get full details of a specific destination by ID' })
  async getDestinationById(@Param('id') id: string) {
    return this.packageService.getDestinationById(id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full details of a specific package by ID' })
  async getById(@Param('id') id: string) {
    return this.packageService.getPackageById(id);
  }

  @Get('code/:code')
  @ApiOperation({ summary: 'Get full details of a package by its unique code' })
  async getByCode(@Param('code') code: string) {
    return this.packageService.getPackageByCode(code);
  }
}

// ========================= ADMIN PACKAGE MANAGEMENT =========================

@ApiTags('Packages - Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN)
@Permissions('MANAGE_PACKAGES')
@Controller({ path: 'admin/packages', version: '1' })
export class AdminPackageController {
  constructor(private packageService: PackageService) {}

  @Get()
  @ApiOperation({ summary: 'List all packages with all statuses (admin view)' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'status', required: false, enum: PackageStatus })
  @ApiQuery({ name: 'search', required: false })
  async listAll(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: PackageStatus,
    @Query('search') search?: string,
  ) {
    return this.packageService.listPackages({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new travel package' })
  async create(@Body() dto: CreatePackageDto) {
    return this.packageService.createPackage(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update an existing package' })
  async update(@Param('id') id: string, @Body() dto: UpdatePackageDto) {
    return this.packageService.updatePackage(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete a package' })
  async delete(@Param('id') id: string) {
    await this.packageService.deletePackage(id);
    return { message: 'Package deleted successfully.' };
  }

  // Pricing
  @Put(':id/pricing')
  @ApiOperation({ summary: 'Set or update package pricing' })
  async setPricing(@Param('id') id: string, @Body() dto: UpsertPricingDto) {
    return this.packageService.setPricing(id, dto);
  }

  // Availability
  @Post(':id/availability')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a new availability window for a package' })
  async addAvailability(@Param('id') id: string, @Body() dto: CreateAvailabilityDto) {
    return this.packageService.addAvailability(id, dto);
  }

  @Put('availability/:availabilityId')
  @ApiOperation({ summary: 'Update an availability slot' })
  async updateAvailability(
    @Param('availabilityId') availabilityId: string,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return this.packageService.updateAvailability(availabilityId, dto);
  }

  @Delete('availability/:availabilityId')
  @ApiOperation({ summary: 'Remove an availability slot' })
  async removeAvailability(@Param('availabilityId') availabilityId: string) {
    await this.packageService.deleteAvailability(availabilityId);
    return { message: 'Availability slot removed successfully.' };
  }

  // Images
  @Post(':id/images')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add an image to a package' })
  async addImage(@Param('id') id: string, @Body() dto: AddImageDto) {
    return this.packageService.addImage(id, dto);
  }

  @Delete('images/:imageId')
  @ApiOperation({ summary: 'Remove an image from a package' })
  async removeImage(@Param('imageId') imageId: string) {
    await this.packageService.removeImage(imageId);
    return { message: 'Image removed successfully.' };
  }

  // Categories
  @Post('categories')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new package category' })
  async createCategory(@Body() dto: CreateCategoryDto) {
    return this.packageService.createCategory(dto);
  }

  @Delete('categories/:id')
  @ApiOperation({ summary: 'Soft-delete a category' })
  async deleteCategory(@Param('id') id: string) {
    await this.packageService.deleteCategory(id);
    return { message: 'Category deleted.' };
  }

  // Geo entities
  @Post('countries')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new country' })
  async createCountry(@Body() dto: CreateCountryDto) {
    return this.packageService.createCountry(dto);
  }

  @Post('cities')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new city under a country' })
  async createCity(@Body() dto: CreateCityDto) {
    return this.packageService.createCity(dto);
  }

  @Post('destinations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new travel destination' })
  async createDestination(@Body() dto: CreateDestinationDto) {
    return this.packageService.createDestination(dto);
  }
}
