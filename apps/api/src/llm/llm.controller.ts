import { Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';

import { LlmService } from './llm.service.js';

@Controller('model')
export class LlmController {
  constructor(@Inject(LlmService) private readonly llm: LlmService) {}

  @Post('smoke')
  @HttpCode(HttpStatus.OK)
  smoke() {
    return this.llm.smoke();
  }
}
