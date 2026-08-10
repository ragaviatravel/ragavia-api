import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { CategoriesService } from '../services/categories.service';
import { CreateCategoryDto, UpdateCategoryDto, CategoryQueryDto } from '../dto/category.dto';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PermissionType } from '../../../common/types';

@ApiTags('Categories')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller({ path: 'categories', version: '1' })
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Create a new package category' })
  async create(@Body() createCategoryDto: CreateCategoryDto) {
    return this.categoriesService.createCategory(createCategoryDto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.VIEW_PACKAGES)
  @ApiOperation({ summary: 'Get list of categories with pagination and filters' })
  async findAll(@Query() query: CategoryQueryDto) {
    return this.categoriesService.getCategories(query);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.VIEW_PACKAGES)
  @ApiOperation({ summary: 'Get details of a single category' })
  async findOne(@Param('id') id: string) {
    return this.categoriesService.getCategoryById(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Update an existing category' })
  async update(@Param('id') id: string, @Body() updateCategoryDto: UpdateCategoryDto) {
    return this.categoriesService.updateCategory(id, updateCategoryDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Permissions(PermissionType.MANAGE_PACKAGES)
  @ApiOperation({ summary: 'Soft delete a category' })
  async remove(@Param('id') id: string) {
    return this.categoriesService.deleteCategory(id);
  }
}
