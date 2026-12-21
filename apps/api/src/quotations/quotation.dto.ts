import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { businessConfig, decimalPattern } from '../config/business.config.js';
import { ListQueryDto } from '../common/pagination.js';
import { EmptyToNull, NormalizeEmail, Trim } from '../common/transforms.js';
import { ProductUnit, QuotationStatus } from '../generated/prisma/enums.js';
import { PRICE } from '../products/product.dto.js';

export class QuotationListQueryDto extends ListQueryDto {
  @IsOptional()
  @IsIn(Object.values(QuotationStatus))
  status?: QuotationStatus;

  @IsOptional()
  @IsUUID()
  projectId?: string;
}

/** Calendar days, like 2026-12-21. No time and no time zone. */
export class QuotationDatesDto {
  @IsISO8601({ strict: true })
  @Length(10, 10)
  issueDate: string;

  @IsISO8601({ strict: true })
  @Length(10, 10)
  validUntil: string;
}

export class QuotationItemDto {
  /** Not given for a line typed by hand. */
  @IsOptional()
  @IsUUID()
  productId?: string | null;

  @Trim()
  @IsString()
  @MinLength(1, { message: 'Every line needs a description' })
  @MaxLength(businessConfig.quotation.itemDescriptionLength)
  description: string;

  /** A note for this line only, e.g. "645 W x 16 = 10 kW". */
  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(businessConfig.quotation.itemMemoLength)
  memo?: string | null;

  @IsIn(Object.values(ProductUnit))
  unit: ProductUnit;

  @Matches(
    decimalPattern(businessConfig.numbers.quantity, { aboveZero: true }),
    {
      message: 'Quantity must be more than 0, with at most 2 decimals',
    },
  )
  quantity: string;

  @Matches(PRICE, { message: 'Enter each price as a number, like 27700' })
  unitPrice: string;
}

class QuotationFieldsDto extends QuotationDatesDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one item' })
  @ArrayMaxSize(businessConfig.quotation.maxItems, {
    message: `A quotation can have at most ${businessConfig.quotation.maxItems} items`,
  })
  @ValidateNested({ each: true })
  @Type(() => QuotationItemDto)
  items: QuotationItemDto[];

  @Matches(decimalPattern(businessConfig.numbers.discount), {
    message: 'Enter the discount as a number, like 5000',
  })
  discount: string;

  @Matches(/^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/, {
    message: 'Tax must be between 0 and 100 percent',
  })
  taxPercent: string;

  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @EmptyToNull()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  terms?: string | null;
}

export class CreateQuotationDto extends QuotationFieldsDto {
  @IsUUID()
  projectId: string;
}

export class UpdateQuotationDto extends QuotationFieldsDto {
  @IsInt()
  @Min(1)
  version: number;
}

export class ChangeStatusDto {
  @IsIn(['SENT', 'ACCEPTED', 'REJECTED'])
  status: Exclude<QuotationStatus, 'DRAFT'>;

  @IsInt()
  @Min(1)
  version: number;
}

/** Emails the PDF to the client. A draft is marked as sent first. */
export class EmailQuotationDto {
  @NormalizeEmail()
  @IsEmail({}, { message: 'This email address does not look right' })
  @MaxLength(254)
  to: string;

  @Trim()
  @IsString()
  @MinLength(1, { message: 'Write a short message' })
  @MaxLength(3000)
  message: string;

  @IsInt()
  @Min(1)
  version: number;
}
