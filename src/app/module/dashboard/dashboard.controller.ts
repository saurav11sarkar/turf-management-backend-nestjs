import {
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import AuthGuard from 'src/app/middlewares/auth.guard';
import { DashboardService, OverviewPeriod } from './dashboard.service';

const OVERVIEW_PERIODS: OverviewPeriod[] = [
  'today',
  'week',
  'month',
  'year',
  'all',
];

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get all dashboard analytics in one request' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @ApiQuery({ name: 'period', required: false, enum: OVERVIEW_PERIODS })
  @ApiQuery({ name: 'year', required: false, type: Number })
  @ApiQuery({
    name: 'month',
    required: false,
    type: Number,
    minimum: 1,
    maximum: 12,
  })
  @HttpCode(HttpStatus.OK)
  async dashboardSummary(
    @Query('period') period?: string,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('refresh') refresh?: string,
  ) {
    if (period && !OVERVIEW_PERIODS.includes(period as OverviewPeriod)) {
      throw new HttpException(
        `period must be one of: ${OVERVIEW_PERIODS.join(', ')}`,
        400,
      );
    }
    const parsedYear = year ? Number(year) : undefined;
    if (parsedYear !== undefined && !Number.isInteger(parsedYear)) {
      throw new HttpException('year must be a valid integer', 400);
    }
    const parsedMonth = month ? Number(month) : undefined;
    if (
      parsedMonth !== undefined &&
      (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12)
    ) {
      throw new HttpException('month must be an integer from 1 to 12', 400);
    }

    const result = await this.dashboardService.dashboardSummary(
      period as OverviewPeriod | undefined,
      parsedYear,
      refresh === '1',
      parsedMonth,
    );
    return {
      message: 'Dashboard analytics retrieved successfully',
      data: result,
    };
  }

  @Get('overview')
  @ApiOperation({
    summary: 'Get dashboard overview data, optionally scoped to a time period',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @ApiQuery({
    name: 'period',
    required: false,
    enum: OVERVIEW_PERIODS,
    description: 'Defaults to "all" (all-time)',
  })
  @HttpCode(HttpStatus.OK)
  async dashboardOverview(@Query('period') period?: string) {
    if (period && !OVERVIEW_PERIODS.includes(period as OverviewPeriod)) {
      throw new HttpException(
        `period must be one of: ${OVERVIEW_PERIODS.join(', ')}`,
        400,
      );
    }

    const result = await this.dashboardService.dashboardOverView(
      period as OverviewPeriod | undefined,
    );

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
