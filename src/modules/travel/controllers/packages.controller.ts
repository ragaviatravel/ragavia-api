import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PackagesService } from '../services/packages.service';
import { CreatePackageDto, UpdatePackageDto, PackageQueryDto } from '../dto/package.dto';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PermissionType } from '../../../common/types';

@ApiTags('Travel Packages')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller({ path: 'packages', version: '1' })
export class PackagesController {
  constructor(private readonly packagesService: PackagesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Create a new travel package with pricing and departures' })
  async create(@Body() createPackageDto: CreatePackageDto) {
    return this.packagesService.createPackage(createPackageDto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.VIEW_PACKAGES)
  @ApiOperation({ summary: 'Get list of packages with pagination, search, and filters' })
  async findAll(@Query() query: PackageQueryDto) {
    return this.packagesService.getPackages(query);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.VIEW_PACKAGES)
  @ApiOperation({ summary: 'Get detailed package data including gallery, pricing, and availability' })
  async findOne(@Param('id') id: string) {
    return this.packagesService.getPackageById(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Update an existing travel package' })
  async update(@Param('id') id: string, @Body() updatePackageDto: UpdatePackageDto) {
    return this.packagesService.updatePackage(id, updatePackageDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Soft delete a travel package' })
  async remove(@Param('id') id: string) {
    return this.packagesService.deletePackage(id);
  }
}
