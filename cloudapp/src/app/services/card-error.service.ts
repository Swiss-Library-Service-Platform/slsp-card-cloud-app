import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

import { CardApiError, CardErrorType } from '../models/card-api.model';

export type AccessDenialReason =
  'authentication' | 'institution' | 'role' | 'authorization';

export function accessDenialReason(
  type: CardErrorType,
): AccessDenialReason | null {
  switch (type) {
    case 'AUTHENTICATION_FAILED':
      return 'authentication';
    case 'INSTITUTION_NOT_ENABLED':
      return 'institution';
    case 'OPERATOR_ROLE_REQUIRED':
      return 'role';
    case 'ACCESS_DENIED':
      return 'authorization';
    default:
      return null;
  }
}

export type CardErrorContext = 'general' | 'card-check' | 'group-load';

export type CardErrorPresentation =
  | {
      readonly kind: 'access';
      readonly reason: AccessDenialReason;
      readonly message: string;
    }
  | { readonly kind: 'warning'; readonly message: string }
  | { readonly kind: 'error'; readonly message: string };

const ERROR_KEYS: Record<CardErrorType, string> = {
  INVALID_USER_GROUP: 'Errors.InvalidUserGroup',
  USER_GROUP_NOT_ELIGIBLE: 'Errors.UserGroupNotEligible',
  EDU_ID_SYNC_NOT_SUPPORTED: 'Errors.EduIdSyncNotSupported',
  EDU_ID_LINK_UNAVAILABLE: 'Errors.EduIdLinkUnavailable',
  SYNC_OUTCOME_UNKNOWN: 'Errors.SyncOutcomeUnknown',
  SYNC_REFRESH_FAILED: 'Errors.SyncRefreshFailed',
  SYNC_PATRON_UNAVAILABLE: 'Errors.SyncPatronUnavailable',
  AUTHENTICATION_FAILED: 'Errors.AuthenticationFailed',
  ACCESS_DENIED: 'Errors.AccessDenied',
  INSTITUTION_NOT_ENABLED: 'Errors.InstitutionNotEnabled',
  OPERATOR_ROLE_REQUIRED: 'Errors.OperatorRoleRequired',
  INVALID_PATRON_ID: 'Errors.InvalidPatronId',
  PATRON_NOT_FOUND: 'Errors.PatronNotFound',
  INVALID_LIBRARY_CARD_NUMBER: 'Errors.InvalidLibraryCardNumber',
  DUPLICATE_LIBRARY_CARD_NUMBER: 'Errors.DuplicateLibraryCardNumber',
  UNSUPPORTED_BLOCK: 'Errors.UnsupportedBlock',
  BLOCK_COMMENT_REQUIRED: 'Errors.BlockCommentRequired',
  STALE_ELEMENT_REFERENCE: 'Errors.StaleElementReference',
  INVALID_SETTINGS_NOTE: 'Errors.InvalidSettingsNote',
  INVALID_INVOICE_POSTAL_ADDRESS: 'Errors.InvalidInvoicePostalAddress',
  INVALID_INVOICE_EMAIL_ADDRESS: 'Errors.InvalidInvoiceEmailAddress',
  ALMA_REQUEST_REJECTED: 'Errors.AlmaRequestRejected',
  ALMA_FAILURE: 'Errors.AlmaFailure',
  REGISTRATION_PLATFORM_FAILURE: 'Errors.RegistrationPlatformFailure',
  REGISTRATION_PLATFORM_UNAVAILABLE: 'Errors.RegistrationPlatformUnavailable',
  UPSTREAM_FAILURE: 'Errors.UpstreamFailure',
  DEPENDENCY_UNAVAILABLE: 'Errors.DependencyUnavailable',
  ALMA_UNAVAILABLE: 'Errors.AlmaUnavailable',
  UNEXPECTED_FAILURE: 'Errors.UnexpectedFailure',
};
const ERROR_KINDS: Record<CardErrorType, 'access' | 'warning' | 'error'> = {
  INVALID_USER_GROUP: 'warning',
  USER_GROUP_NOT_ELIGIBLE: 'warning',
  EDU_ID_SYNC_NOT_SUPPORTED: 'warning',
  EDU_ID_LINK_UNAVAILABLE: 'warning',
  SYNC_OUTCOME_UNKNOWN: 'error',
  SYNC_REFRESH_FAILED: 'error',
  SYNC_PATRON_UNAVAILABLE: 'warning',
  AUTHENTICATION_FAILED: 'access',
  ACCESS_DENIED: 'access',
  INSTITUTION_NOT_ENABLED: 'access',
  OPERATOR_ROLE_REQUIRED: 'access',
  INVALID_PATRON_ID: 'warning',
  PATRON_NOT_FOUND: 'warning',
  INVALID_LIBRARY_CARD_NUMBER: 'warning',
  DUPLICATE_LIBRARY_CARD_NUMBER: 'warning',
  UNSUPPORTED_BLOCK: 'warning',
  BLOCK_COMMENT_REQUIRED: 'warning',
  STALE_ELEMENT_REFERENCE: 'warning',
  INVALID_SETTINGS_NOTE: 'warning',
  INVALID_INVOICE_POSTAL_ADDRESS: 'warning',
  INVALID_INVOICE_EMAIL_ADDRESS: 'warning',
  ALMA_REQUEST_REJECTED: 'error',
  ALMA_FAILURE: 'error',
  REGISTRATION_PLATFORM_FAILURE: 'error',
  REGISTRATION_PLATFORM_UNAVAILABLE: 'error',
  UPSTREAM_FAILURE: 'error',
  DEPENDENCY_UNAVAILABLE: 'error',
  ALMA_UNAVAILABLE: 'error',
  UNEXPECTED_FAILURE: 'error',
};
const SUPPORT_ID_TYPES: ReadonlySet<CardErrorType> = new Set([
  'EDU_ID_LINK_UNAVAILABLE',
  'SYNC_OUTCOME_UNKNOWN',
  'SYNC_REFRESH_FAILED',
  'SYNC_PATRON_UNAVAILABLE',
  'AUTHENTICATION_FAILED',
  'ACCESS_DENIED',
  'INSTITUTION_NOT_ENABLED',
  'OPERATOR_ROLE_REQUIRED',
  'PATRON_NOT_FOUND',
  'ALMA_REQUEST_REJECTED',
  'ALMA_FAILURE',
  'REGISTRATION_PLATFORM_FAILURE',
  'REGISTRATION_PLATFORM_UNAVAILABLE',
  'ALMA_UNAVAILABLE',
  'UNEXPECTED_FAILURE',
]);
const SAFE_SUPPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;

@Injectable({ providedIn: 'root' })
export class CardErrorService {
  private readonly translate = inject(TranslateService);

  // Render these messages through Angular’s HTML sanitization, as the SDK alerts do.
  public message(
    error: unknown,
    entityDescription?: string,
    context: CardErrorContext = 'general',
  ): string {
    return this.presentation(error, entityDescription, context).message;
  }

  public presentation(
    error: unknown,
    entityDescription?: string,
    context: CardErrorContext = 'general',
  ): CardErrorPresentation {
    const apiError = normalizeCardError(error);
    const message = this.localizedMessage(apiError, entityDescription, context);
    const kind = ERROR_KINDS[apiError.type];
    const reason = accessDenialReason(apiError.type);

    if (reason) {
      return { kind: 'access', reason, message };
    }

    return { kind: kind === 'warning' ? 'warning' : 'error', message };
  }

  private localizedMessage(
    error: CardApiError,
    entityDescription: string | undefined,
    context: CardErrorContext,
  ): string {
    const description = safeEntityDescription(entityDescription);
    const messages = error.messages.filter((detail) => detail.trim() !== '');
    let key =
      error.type === 'ALMA_REQUEST_REJECTED' && messages.length > 0
        ? 'Errors.AlmaRequestRejectedWithMessages'
        : ERROR_KEYS[error.type];

    if (context === 'group-load' && ERROR_KINDS[error.type] === 'error') {
      key = 'Errors.GroupsLoadFailed';
    } else if (
      context === 'card-check' &&
      (error.type === 'REGISTRATION_PLATFORM_FAILURE' ||
        error.type === 'REGISTRATION_PLATFORM_UNAVAILABLE')
    ) {
      key = 'Errors.CardCheckFailed';
    }

    const explanation = this.translate.instant(key, {
      entityDescription:
        description || this.translate.instant('Errors.SelectedPatron'),
    });
    const message = [explanation, ...messages.map(escapeHtml)].join('<br>');
    const errorId = SUPPORT_ID_TYPES.has(error.type)
      ? safeSupportId(error.errorId)
      : null;

    if (!errorId) {
      return message;
    }

    return `${message} <small class="slsp-support-reference">${this.translate.instant(
      'Errors.SupportId',
      {
        errorId,
      },
    )}</small>`;
  }
}

export function normalizeCardError(error: unknown): CardApiError {
  if (isCardApiError(error)) {
    return error;
  }

  if (error instanceof HttpErrorResponse) {
    if (isHttpCardApiError(error.error, error.status)) {
      return error.error;
    }

    // JWT middleware can reject a session before the typed API mapper runs.
    if (error.status === 401) {
      return emptyError('AUTHENTICATION_FAILED');
    }

    if (error.status === 502) {
      return emptyError('UPSTREAM_FAILURE');
    }

    if (error.status === 0 || error.status === 503 || error.status === 504) {
      return emptyError('DEPENDENCY_UNAVAILABLE');
    }
  }

  return emptyError('UNEXPECTED_FAILURE');
}

function isCardApiError(value: unknown): value is CardApiError {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate['type'] === 'string' &&
    Object.prototype.hasOwnProperty.call(ERROR_KEYS, candidate['type']) &&
    typeof candidate['errorId'] === 'string' &&
    Array.isArray(candidate['messages']) &&
    candidate['messages'].every(
      (message: unknown) => typeof message === 'string',
    )
  );
}

function isHttpCardApiError(
  value: unknown,
  status: number,
): value is CardApiError {
  return (
    isCardApiError(value) &&
    value.type !== 'UPSTREAM_FAILURE' &&
    value.type !== 'DEPENDENCY_UNAVAILABLE' &&
    value.errorId.trim() !== '' &&
    SAFE_SUPPORT_ID.test(value.errorId.trim()) &&
    errorStatus(value.type) === status
  );
}

function safeSupportId(errorId: string): string | null {
  const value = errorId.trim();

  return SAFE_SUPPORT_ID.test(value) ? value : null;
}

function safeEntityDescription(description: string | undefined): string {
  return escapeHtml(
    (description ?? '')
      .replace(/[\u0000-\u001f\u007f]/gu, '')
      .trim()
      .slice(0, 200),
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
    .replace(/'/gu, '&#39;');
}

function errorStatus(type: CardErrorType): number {
  switch (type) {
    case 'SYNC_PATRON_UNAVAILABLE':
      return 404;
    case 'SYNC_REFRESH_FAILED':
      return 502;
    case 'SYNC_OUTCOME_UNKNOWN':
      return 503;
    case 'EDU_ID_SYNC_NOT_SUPPORTED':
      return 400;
    case 'EDU_ID_LINK_UNAVAILABLE':
    case 'USER_GROUP_NOT_ELIGIBLE':
      return 409;
    case 'INVALID_USER_GROUP':
      return 400;
    case 'AUTHENTICATION_FAILED':
      return 401;
    case 'ACCESS_DENIED':
    case 'INSTITUTION_NOT_ENABLED':
    case 'OPERATOR_ROLE_REQUIRED':
      return 403;
    case 'INVALID_PATRON_ID':
    case 'INVALID_LIBRARY_CARD_NUMBER':
    case 'UNSUPPORTED_BLOCK':
    case 'BLOCK_COMMENT_REQUIRED':
    case 'INVALID_INVOICE_POSTAL_ADDRESS':
    case 'INVALID_INVOICE_EMAIL_ADDRESS':
      return 400;
    case 'PATRON_NOT_FOUND':
      return 404;
    case 'DUPLICATE_LIBRARY_CARD_NUMBER':
    case 'STALE_ELEMENT_REFERENCE':
    case 'INVALID_SETTINGS_NOTE':
      return 409;
    case 'UPSTREAM_FAILURE':
    case 'REGISTRATION_PLATFORM_FAILURE':
    case 'ALMA_FAILURE':
    case 'ALMA_REQUEST_REJECTED':
      return 502;
    case 'DEPENDENCY_UNAVAILABLE':
    case 'REGISTRATION_PLATFORM_UNAVAILABLE':
    case 'ALMA_UNAVAILABLE':
      return 503;
    case 'UNEXPECTED_FAILURE':
      return 500;
  }
}

function emptyError(type: CardErrorType): CardApiError {
  return { type, errorId: '', messages: [] };
}
