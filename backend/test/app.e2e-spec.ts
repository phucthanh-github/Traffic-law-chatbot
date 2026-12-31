import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Readable } from 'node:stream';
import { AppModule } from '../src/app.module';
import { ChatService } from '../src/chat/chat.service';

describe('Chat gateway', () => {
  let app: INestApplication;
  const recognizeSigns = jest.fn();
  const getChatStream = jest.fn();

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ChatService)
      .useValue({ recognizeSigns, getChatStream })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(() => app.close());

  it('accepts an image without a question', async () => {
    const image = Buffer.from([0xff, 0xd8, 0xff]);
    recognizeSigns.mockResolvedValueOnce({ detections: [] });
    await request(app.getHttpServer())
      .post('/chat/signs')
      .set('Content-Type', 'image/jpeg')
      .send(image)
      .expect(200, { detections: [] });
    expect(recognizeSigns).toHaveBeenCalledWith(image, 'image/jpeg');
  });

  it('rejects unsupported uploads and oversized images', async () => {
    await request(app.getHttpServer())
      .post('/chat/signs')
      .send({ image: 'fake' })
      .expect(415);
    await request(app.getHttpServer())
      .post('/chat/signs')
      .set('Content-Type', 'image/png')
      .send(Buffer.alloc(5242881))
      .expect(413);
  });

  it('still streams text chat with the recognition history', async () => {
    const chatHistory = [
      { role: 'assistant', content: 'Cấm đi ngược chiều (P-102)' },
    ];
    const event = 'data: {"type":"done"}\n\n';
    getChatStream.mockResolvedValueOnce(Readable.from([event]));
    await request(app.getHttpServer())
      .post('/chat')
      .send({ question: 'Biển này là gì?', chatHistory })
      .expect(201, event);
    expect(getChatStream).toHaveBeenCalledWith('Biển này là gì?', chatHistory);
  });
});
