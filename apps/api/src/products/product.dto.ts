import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { businessConfig, decimalPattern } from '../config/business.config.js';
import { ListQueryDto } from '../common/pagination.js';
import { EmptyToNull, SingleLine, Trim } from '../common/transforms.js';
import { ProductCategory, ProductUnit } from '../generated/prisma/enums.js';

/** Money is sent as text, so no rounding happens on the way. Below 100 million. */
export const PRICE = decimalPattern(businessConfig.numbers.price);

export class ProductListQueryDto extends ListQueryDto {
  @IsOptional()
  @IsIn(Object.values(ProductCategory))
  category?: ProductCategory;

  /** "true" also lists hidden products. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => value === 'true')
  includeHidden?: boolean;
}

export class CreateProductDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z0-9][A-Z0-9/._-]{0,29}$/, {
    message: 'Code can have letters, numbers, - and /. Example: SP-1003',
  })
  code: string;

  @SingleLine()
  @IsString()
  @MinLength(1, { message: 'Enter the product name' })
  @MaxLength(200)
  name: string;

  /** Long text printed on quotations: model, warranty, certificates. */
  @Trim()
  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(businessConfig.quotation.itemDescriptionLength)
  description?: string | null;

  @IsIn(Object.values(ProductCategory))
  category: ProductCategory;

  @IsIn(Object.values(ProductUnit))
  unit: ProductUnit;

  @Matches(PRICE, { message: 'Enter the price as a number, like 27700' })
  unitPrice: string;
}

export class UpdateProductDto extends CreateProductDto {
  @IsBoolean()
  active: boolean;

  @IsInt()
  @Min(1)
  version: number;
}
