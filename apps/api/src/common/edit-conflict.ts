import { ConflictException } from '@nestjs/common';

/**
 * Someone else saved this record after the user opened it. Their version
 * number no longer matches, so saving would undo the other person's work.
 */
export function editConflict(what: string): ConflictException {
  return new ConflictException({
    statusCode: 409,
    error: 'EDIT_CONFLICT',
    message: `Someone else just changed this ${what}. Reload the page to see the latest version.`,
  });
}
