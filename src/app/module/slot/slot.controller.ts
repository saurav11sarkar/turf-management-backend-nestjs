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
  UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import pick from '../../helpers/pick';
import AuthGuard from '../../middlewares/auth.guard';
import { CreateSlotDto } from './dto/create-slot.dto';
import { SlotService } from './slot.service';

@ApiTags('slot')
@Controller('slot')
export class SlotController {
  constructor(private readonly slotService: SlotService) {}

  @Post()
  @ApiOperation({ summary: 'Create slot' })
  @ApiConsumes('multipart/form-data')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @UseInterceptors(AnyFilesInterceptor())
  @HttpCode(HttpStatus.CREATED)
  async createSlot(@Req() req: Request, @Body() createSlotDto: CreateSlotDto) {
    const result = await this.slotService.createSlot(
      req.user!.id,
      createSlotDto,
    );

    return {
      message: 'Slot created successfully',
      data: result,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all slots' })
  @ApiQuery({ name: 'searchTerm', required: false })
  @ApiQuery({ name: 'day', required: false })
  @ApiQuery({ name: 'slotTime', required: false })
  @ApiQuery({ name: 'durationMinutes', required: false })
  @ApiQuery({ name: 'basePrice', required: false })
  @ApiQuery({ name: 'available', required: false })
  @ApiQuery({ name: 'isBooked', required: false })
  @ApiQuery({ name: 'note', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  @HttpCode(HttpStatus.OK)
  async getAllSlots(@Req() req: Request) {
    const filters = pick(req.query, [
      'searchTerm',
      'day',
      'slotTime',
      'durationMinutes',
      'basePrice',
      'available',
      'isBooked',
      'note',
    ]);
    const params = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
    const result = await this.slotService.getAllSlots(filters, params);

    return {
      message: 'Slots fetched successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single slot' })
  @HttpCode(HttpStatus.OK)
  async getSingleSlot(@Param('id') id: string) {
    const result = await this.slotService.getSingleSlot(id);

    return {
      message: 'Slot fetched successfully',
      data: result,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update slot' })
  @ApiConsumes('multipart/form-data')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @UseInterceptors(AnyFilesInterceptor())
  @HttpCode(HttpStatus.OK)
  async updateSlot(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() updateSlotDto: CreateSlotDto,
  ) {
    const result = await this.slotService.updateSlot(
      req.user!.id,
      id,
      updateSlotDto,
    );
    return {
      message: 'Slot updated successfully',
      data: result,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete slot' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async deleteSlot(@Param('id') id: string) {
    const result = await this.slotService.deleteSlot(id);
    return {
      message: 'Slot deleted successfully',
      data: result,
    };
  }
}
