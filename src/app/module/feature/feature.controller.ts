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
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import pick from '../../helpers/pick';
import AuthGuard from '../../middlewares/auth.guard';
import { CreateFeatureDto } from './dto/create-feature.dto';
import { UpdateFeatureDto } from './dto/update-feature.dto';
import { FeatureService } from './feature.service';

@ApiTags('Feature')
@Controller('feature')
export class FeatureController {
  constructor(private readonly featureService: FeatureService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new feature' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.CREATED)
  async createFeature(@Body() createFeatureDto: CreateFeatureDto) {
    const result = await this.featureService.createFeature(createFeatureDto);

    return {
      message: 'Feature created successfully',
      data: result,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all features' })
  @ApiQuery({ name: 'searchTerm', required: false, type: String })
  @ApiQuery({ name: 'addFeature', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'sortBy', required: false, type: String })
  @ApiQuery({ name: 'sortOrder', required: false, type: String })
  @HttpCode(HttpStatus.OK)
  async getAllFeatures(@Req() req: Request) {
    const filters = pick(req.query, ['searchTerm', 'addFeature']);
    const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
    const result = await this.featureService.getAllFeatures(filters, options);

    return {
      message: 'Features retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single feature by ID' })
  @HttpCode(HttpStatus.OK)
  async getSingleFeature(@Param('id') id: string) {
    const result = await this.featureService.getSingleFeature(id);

    return {
      message: 'Feature retrieved successfully',
      data: result,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a feature by ID' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async updateFeature(
    @Param('id') id: string,
    @Body() updateFeatureDto: UpdateFeatureDto,
  ) {
    const result = await this.featureService.updateFeature(
      id,
      updateFeatureDto,
    );

    return {
      message: 'Feature updated successfully',
      data: result,
    };
  }

  @Patch(':id/add')
  @ApiOperation({ summary: 'Add items to addFeature list' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        addFeature: {
          type: 'array',
          items: { type: 'string' },
          example: ['feature1', 'feature2'],
        },
      },
    },
  })
  async addFeatureItems(
    @Param('id') id: string,
    @Body() createFeatureDto: CreateFeatureDto,
  ) {
    const items = createFeatureDto.addFeature ?? [];
    const result = await this.featureService.addFeatureItems(id, items);

    return {
      message: 'Features added to list successfully',
      data: result,
    };
  }

  @Patch(':id/remove')
  @ApiOperation({
    summary: 'Remove item from addFeature',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        features: {
          type: 'string',
          example: 'feature2',
        },
      },
    },
  })
  @HttpCode(HttpStatus.OK)
  async removeFeatureItems(
    @Param('id') id: string,
    @Body() removeFeatureDto: { features: string },
  ) {
    const result = await this.featureService.removeFeatureItems(
      id,
      removeFeatureDto.features,
    );

    return {
      message: 'Feature removed from list successfully',
      data: result,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a feature by ID' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async removeFeature(@Param('id') id: string) {
    const result = await this.featureService.removeFeature(id);

    return {
      message: 'Feature deleted successfully',
      data: result,
    };
  }
}
