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
  Query,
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
import { CreateSlotDto } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { SlotService } from './slot.service';

@ApiTags('slot')
@Controller('slot')
export class SlotController {
  constructor(private readonly slotService: SlotService) {}

  // ---------- Public: website booking page ----------

  @Get('availability')
  @ApiOperation({
    summary:
      'Get every slot for a given date, generated from the weekly rules + existing bookings. Works for any date, even ones nobody set up yet.',
  })
  @ApiQuery({ name: 'date', required: true, example: '2027-03-15' })
  @ApiQuery({ name: 'onlyAvailable', required: false, example: 'true' })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Filter by slotTime text',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['available', 'booked', 'past'],
  })
  @HttpCode(HttpStatus.OK)
  async getAvailability(
    @Query('date') date: string,
    @Query('onlyAvailable') onlyAvailable?: string,
    @Query('search') search?: string,
    @Query('status') status?: 'available' | 'booked' | 'past',
  ) {
    const result = await this.slotService.getAvailability(date, {
      onlyAvailable: onlyAvailable === 'true',
      search,
      status,
    });
    return { message: 'Availability fetched successfully', data: result };
  }

  // ---------- Admin: manage the weekly rules ----------

  @Post()
  @ApiOperation({
    summary:
      'Create the weekly rule for a day (upsert; applies to every future date on that weekday, forever)',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.CREATED)
  async createSlot(@Req() req: Request, @Body() dto: CreateSlotDto) {
    const result = await this.slotService.createSlot(req.user!.id, dto);
    return {
      message: `${result.count} slot(s) saved for ${result.day}`,
      data: result.data,
    };
  }

  @Get()
  @ApiOperation({
    summary: 'List all slot rules — filter by day/slotTime, paginated',
  })
  @ApiQuery({ name: 'day', required: false })
  @ApiQuery({ name: 'slotTime', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async listSlots(@Req() req: Request) {
    const filters = pick(req.query, ['day', 'slotTime']);
    const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
    const result = await this.slotService.listSlots(filters, options);
    return {
      message: 'Slots fetched successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a slot rule by id (e.g. change its price)' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async updateSlot(@Param('id') id: string, @Body() dto: UpdateSlotDto) {
    const result = await this.slotService.updateSlot(id, dto);
    return { message: 'Slot updated successfully', data: result };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a slot rule by id' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async deleteSlot(@Param('id') id: string) {
    const result = await this.slotService.deleteSlot(id);
    return { message: 'Slot deleted successfully', data: result };
  }
}
