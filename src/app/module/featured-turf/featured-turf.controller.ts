import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import pick from '../../helpers/pick';
import AuthGuard from '../../middlewares/auth.guard';
import { CreateFeaturedTurfDto } from './dto/create-featured-turf.dto';
import { UpdateFeaturedTurfDto } from './dto/update-featured-turf.dto';
import { FeaturedTurfService } from './featured-turf.service';

@ApiTags('Featured Turf')
@Controller('featured-turf')
export class FeaturedTurfController {
  constructor(private readonly featuredTurfService: FeaturedTurfService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new featured turf' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.CREATED)
  async createFeaturedTurf(
    @Body() createFeaturedTurfDto: CreateFeaturedTurfDto,
  ) {
    const result = await this.featuredTurfService.createFeaturedTurf(
      createFeaturedTurfDto,
    );

    return {
      message: 'Featured Turf created successfully',
      data: result,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all featured turfs' })
  @ApiQuery({ name: 'searchTerm', required: false, type: String })
  @ApiQuery({ name: 'name', required: false, type: String })
  @ApiQuery({ name: 'location', required: false, type: String })
  @ApiQuery({ name: 'teams', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'sortBy', required: false, type: String })
  @ApiQuery({ name: 'sortOrder', required: false, type: String })
  @HttpCode(HttpStatus.OK)
  async getAllFeaturedTurfs(@Req() req: Request) {
    const filters = pick(req.query, [
      'searchTerm',
      'name',
      'location',
      'teams',
    ]);
    const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
    const result = await this.featuredTurfService.getAllFeaturedTurfs(
      filters,
      options,
    );

    return {
      message: 'Featured Turfs retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single featured turf by ID' })
  @HttpCode(HttpStatus.OK)
  async getSingleFeaturedTurf(@Param('id') id: string) {
    const result = await this.featuredTurfService.getSingleFeaturedTurf(id);

    return {
      message: 'Featured Turf retrieved successfully',
      data: result,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a featured turf by ID' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async updateFeaturedTurf(
    @Param('id') id: string,
    @Body() updateFeaturedTurfDto: UpdateFeaturedTurfDto,
  ) {
    const result = await this.featuredTurfService.updateFeaturedTurf(
      id,
      updateFeaturedTurfDto,
    );

    return {
      message: 'Featured Turf updated successfully',
      data: result,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a featured turf by ID' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async removeFeaturedTurf(@Param('id') id: string) {
    const result = await this.featuredTurfService.removeFeaturedTurf(id);

    return {
      message: 'Featured Turf deleted successfully',
      data: result,
    };
  }
}
