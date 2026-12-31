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
import { ChatService } from './chat.service';
import * as express from 'express';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('health')
  health() {
    return this.chatService.health();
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
    return this.chatService.recognizeSigns(image, type);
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
      const stream = await this.chatService.getChatStream(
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
