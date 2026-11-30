import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('ready')
  getReadiness() {
    return { status: 'ready' };
  }
}
