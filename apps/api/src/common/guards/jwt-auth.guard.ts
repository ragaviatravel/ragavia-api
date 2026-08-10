import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { verifyToken } from '@ragavia/auth';
import { UserSessionPayload } from '@ragavia/types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }

    const token = authHeader.split(' ')[1];
    try {
      const secret = process.env.JWT_SECRET || 'ragavia-secret';
      const decodedPayload = verifyToken<UserSessionPayload>(token, secret);
      request.user = decodedPayload;
      return true;
    } catch (err: any) {
      throw new UnauthorizedException('Token verification failed: ' + err.message);
    }
  }
}
