import { PartialType } from '@nestjs/swagger';
import { CreateFeaturedTurfDto } from './create-featured-turf.dto';

export class UpdateFeaturedTurfDto extends PartialType(CreateFeaturedTurfDto) {}
