import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Res,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { AppService } from './app.service';
import * as express from 'express';

@Controller('chat')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  health() {
    return this.appService.health();
  }

  @Post('signs')
  @HttpCode(200)
  recognizeSigns(@Body() image: Buffer, @Headers('content-type') type: string) {
    if (
      !Buffer.isBuffer(image) ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(type)
    ) {
      throw new UnsupportedMediaTypeException(
        'Vui lòng gửi ảnh JPEG, PNG hoặc WebP.',
      );
    }
    return this.appService.recognizeSigns(image, type);
  }

  @Post()
  async chat(
    @Body('question') question: string,
    @Body('chatHistory') chatHistory: any[],
    @Res() res: express.Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      const stream = await this.appService.getChatStream(
        question,
        chatHistory || [],
      );
      stream.pipe(res);
    } catch (err) {
      res.write(`data: {"type": "error", "content": "${err.message}"}\n\n`);
      res.end();
    }
  }
}
