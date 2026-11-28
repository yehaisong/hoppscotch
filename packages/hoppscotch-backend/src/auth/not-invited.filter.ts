import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { AUTH_USER_NOT_INVITED } from 'src/errors';

/**
 * Used on the SSO callback routes. When sign-up is refused because the
 * email was not invited, send the browser back to the app with
 * ?auth_error=not_invited (the app shows a message) instead of a raw JSON 401.
 */
@Catch(UnauthorizedException)
export class NotInvitedRedirectFilter implements ExceptionFilter {
  constructor(private readonly configService: ConfigService) {}

  catch(exception: UnauthorizedException, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception.message === AUTH_USER_NOT_INVITED) {
      const base = this.configService.get<string>('VITE_BASE_URL') ?? '/';
      return res.redirect(
        `${base.replace(/\/+$/, '')}/?auth_error=not_invited`,
      );
    }

    return res.status(exception.getStatus()).json(exception.getResponse());
  }
}
