import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ServiceUnavailableException } from '@nestjs/common';
import { ChatService } from './chat.service';

describe('Traffic sign gateway', () => {
  const post = jest.fn();
  let service: ChatService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        ChatService,
        { provide: HttpService, useValue: { axiosRef: { post } } },
      ],
    }).compile();
    service = module.get(ChatService);
  });

  it('forwards the original image bytes and MIME type', async () => {
    const image = Buffer.from([0xff, 0xd8, 0xff]);
    const data = { detections: [] };
    post.mockResolvedValueOnce({ data });
    await expect(service.recognizeSigns(image, 'image/jpeg')).resolves.toEqual(
      data,
    );
    expect(post).toHaveBeenCalledWith(
      `http://127.0.0.1:${process.env.AI_PORT || 8000}/chat/signs`,
      image,
      expect.objectContaining({ headers: { 'Content-Type': 'image/jpeg' } }),
    );
  });

  it('handles a service outage', async () => {
    post.mockRejectedValueOnce(new Error('offline'));
    await expect(
      service.recognizeSigns(Buffer.alloc(1), 'image/png'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
