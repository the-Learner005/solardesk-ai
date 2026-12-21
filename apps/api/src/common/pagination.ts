import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { businessConfig } from '../config/business.config.js';
import { Trim } from './transforms.js';

export const PAGE_SIZE = businessConfig.pageSize;

/** ?search=...&page=... on every list. */
export class ListQueryDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page: number = 1;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function pageArgs(page: number) {
  return { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE };
}

/** PostgreSQL treats % and _ as wildcards in a search; make them plain text. */
export function searchText(search: string): string {
  return search.replace(/[\\%_]/g, '\\$&');
}
