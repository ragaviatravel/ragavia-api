import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DestinationsService } from '../services/destinations.service';
import { CreateDestinationDto, UpdateDestinationDto, DestinationQueryDto, CreateCountryDto, CreateCityDto } from '../dto/destination.dto';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PermissionType } from '../../../common/types';

@ApiTags('Destinations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller({ path: 'destinations', version: '1' })
export class DestinationsController {
  constructor(private readonly destinationsService: DestinationsService) {}

  @Get('countries')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.VIEW_PACKAGES)
  @ApiOperation({ summary: 'Get list of countries for selectors' })
  async getCountries() {
    return this.destinationsService.getCountries();
  }

  @Post('countries')
  @HttpCode(HttpStatus.CREATED)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Add a new country record' })
  async createCountry(@Body() dto: CreateCountryDto) {
    return this.destinationsService.createCountry(dto);
  }

  @Get('cities')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.VIEW_PACKAGES)
  @ApiOperation({ summary: 'Get list of cities with optional country filtering' })
  async getCities(@Query('countryId') countryId?: string) {
    return this.destinationsService.getCities(countryId);
  }

  @Post('cities')
  @HttpCode(HttpStatus.CREATED)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Add a new city record mapping to a country' })
  async createCity(@Body() dto: CreateCityDto) {
    return this.destinationsService.createCity(dto);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Create a new destination mapping' })
  async create(@Body() createDestinationDto: CreateDestinationDto) {
    return this.destinationsService.createDestination(createDestinationDto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.VIEW_PACKAGES)
  @ApiOperation({ summary: 'Get list of destinations with pagination and filters' })
  async findAll(@Query() query: DestinationQueryDto) {
    return this.destinationsService.getDestinations(query);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.VIEW_PACKAGES)
  @ApiOperation({ summary: 'Get details of a single destination' })
  async findOne(@Param('id') id: string) {
    return this.destinationsService.getDestinationById(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Update an existing destination' })
  async update(@Param('id') id: string, @Body() updateDestinationDto: UpdateDestinationDto) {
    return this.destinationsService.updateDestination(id, updateDestinationDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Soft delete a destination mapping' })
  async remove(@Param('id') id: string) {
    return this.destinationsService.deleteDestination(id);
  }
}
