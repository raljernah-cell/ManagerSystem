import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { config } from '../config';
import { AuthUser, CurrentUser, Public } from '../common/auth-context';
import { AuthService } from './auth.service';
import { ChangePasswordDto, LoginDto } from './auth.dto';

const REFRESH_COOKIE = 'shifa_refresh';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const ip = req.ip ?? '';
    const userAgent = String(req.headers['user-agent'] ?? '');
    const { tokens, profile } = await this.auth.login(dto.username, dto.password, ip, userAgent);
    this.setRefreshCookie(res, tokens.refreshToken, tokens.refreshExpiresAt);
    return { accessToken: tokens.accessToken, expiresIn: config.accessTtl, user: profile };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = (req.cookies ?? {})[REFRESH_COOKIE] as string | undefined;
    const tokens = await this.auth.refresh(token, req.ip ?? '', String(req.headers['user-agent'] ?? ''));
    this.setRefreshCookie(res, tokens.refreshToken, tokens.refreshExpiresAt);
    return { accessToken: tokens.accessToken, expiresIn: config.accessTtl };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@CurrentUser() user: AuthUser, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(user.sessionId, user.id, req.ip ?? '', String(req.headers['user-agent'] ?? ''));
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
    return { ok: true };
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.profile(user.id);
  }

  @Post('change-password')
  @HttpCode(200)
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    // The caller must still present a valid session, so the id comes from the token.
    await this.auth.changePassword(user.id, dto.currentPassword, dto.newPassword);
    return { ok: true, message: 'تم تغيير كلمة المرور، يرجى تسجيل الدخول مجدداً' };
  }

  private setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
    res.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      path: '/api/v1/auth',
      expires: expiresAt,
    });
  }
}
