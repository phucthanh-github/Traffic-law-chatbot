import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { raw } from 'express';
import { ChatController } from './chat/chat.controller';
import { ChatService } from './chat/chat.service';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [HttpModule], // Nhớ import cái này
  controllers: [ChatController],
  providers: [ChatService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(raw({ type: 'image/*', limit: '5mb', inflate: false }))
      .forRoutes('chat/signs');
  }
}
