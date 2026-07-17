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
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { fileUpload } from '../../helpers/fileUploder';
import pick from '../../helpers/pick';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewService } from './review.service';

@ApiTags('Review')
@Controller('review')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post()
  @ApiOperation({ summary: 'Create Review' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'yourPhoto', maxCount: 1 },
        { name: 'matchPhoto', maxCount: 1 },
      ],
      fileUpload.uploadConfig,
    ),
  )
  @HttpCode(HttpStatus.CREATED)
  async createReview(
    @Body() createReviewDto: CreateReviewDto,
    @UploadedFiles()
    files?: {
      yourPhoto?: Express.Multer.File[];
      matchPhoto?: Express.Multer.File[];
    },
  ) {
    const result = await this.reviewService.createReview(
      createReviewDto,
      files,
    );
    return {
      message: 'Review created successfully',
      data: result,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get All Review' })
  @ApiQuery({ name: 'searchTerm', required: false })
  @ApiQuery({ name: 'name', required: false })
  @ApiQuery({ name: 'review', required: false })
  @ApiQuery({ name: 'rating', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false })
  @HttpCode(HttpStatus.OK)
  async getAllReview(@Req() req: Request) {
    const filter = pick(req.query, ['searchTerm', 'name', 'review', 'rating']);
    const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
    const result = await this.reviewService.getAllReview(filter, options);

    return {
      message: 'Review retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get Single Review' })
  @HttpCode(HttpStatus.OK)
  async getSingleReview(@Param('id') id: string) {
    const result = await this.reviewService.getSingleReview(id);
    return {
      message: 'Review retrieved successfully',
      data: result,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update Review' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'yourPhoto', maxCount: 1 },
        { name: 'matchPhoto', maxCount: 1 },
      ],
      fileUpload.uploadConfig,
    ),
  )
  @HttpCode(HttpStatus.OK)
  async updateReview(
    @Param('id') id: string,
    @Body() updateReviewDto: UpdateReviewDto,
    @UploadedFiles()
    files?: {
      yourPhoto?: Express.Multer.File[];
      matchPhoto?: Express.Multer.File[];
    },
  ) {
    const result = await this.reviewService.updateReview(
      id,
      updateReviewDto,
      files,
    );
    return {
      message: 'Review updated successfully',
      data: result,
    };
  }

  @Delete(':id')
  async deleteReview(@Param('id') id: string) {
    const result = await this.reviewService.deleteReview(id);
    return {
      message: 'Review deleted successfully',
      data: result,
    };
  }
}
