import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import AuthGuard from 'src/app/middlewares/auth.guard';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Get dashboard overview data',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async dashboardOverview() {
    const result = await this.dashboardService.dashboardOverView();

    return {
      message: 'Dashboard overview retrieved successfully',
      data: result,
    };
  }

  @Get('bookings-revenue-trend')
  @ApiOperation({
    summary: 'Get monthly bookings & revenue trend (for the trend line chart)',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @ApiQuery({ name: 'year', required: false, type: Number })
  @HttpCode(HttpStatus.OK)
  async bookingsRevenueTrend(@Query('year') year?: string) {
    const result = await this.dashboardService.bookingsRevenueTrend(
      year ? Number(year) : undefined,
    );

    return {
      message: 'Bookings & revenue trend retrieved successfully',
      data: result,
    };
  }

  @Get('slot-distribution')
  @ApiOperation({
    summary:
      'Get booked slot distribution by time of day (Morning/Evening/Night) plus today’s available slot count',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async slotDistribution() {
    const result = await this.dashboardService.slotDistribution();

    return {
      message: 'Slot distribution retrieved successfully',
      data: result,
    };
  }

  @Get('monthly-performance')
  @ApiOperation({
    summary: 'Get monthly bookings & revenue performance (for the bar chart)',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @ApiQuery({ name: 'year', required: false, type: Number })
  @HttpCode(HttpStatus.OK)
  async monthlyPerformance(@Query('year') year?: string) {
    const result = await this.dashboardService.monthlyPerformance(
      year ? Number(year) : undefined,
    );

    return {
      message: 'Monthly performance retrieved successfully',
      data: result,
    };
  }
}
