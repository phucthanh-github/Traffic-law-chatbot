import {
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { isAxiosError } from 'axios';
import { lastValueFrom } from 'rxjs';
import { Readable } from 'stream';

@Injectable()
export class ChatService {
  private readonly chatUrl = `http://127.0.0.1:${process.env.AI_PORT || 8000}/chat`;

  constructor(private readonly httpService: HttpService) {}

  async health() {
    try {
      await this.httpService.axiosRef.get(`${this.chatUrl}/health`, { timeout: 3000 });
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('AI service unavailable');
    }
  }

  async recognizeSigns(image: Buffer, type: string) {
    try {
      const response = await this.httpService.axiosRef.post(
        `${this.chatUrl}/signs`,
        image,
        { headers: { 'Content-Type': type }, timeout: 60000 },
      );
      return response.data;
    } catch (error) {
      if (isAxiosError<{ detail: string }>(error) && error.response) {
        const { status, data } = error.response;
        if (
          [400, 413, 415, 503].includes(status) &&
          typeof data.detail === 'string'
        ) {
          throw new HttpException(data.detail, status);
        }
      }
      throw new ServiceUnavailableException(
        'Không kết nối được dịch vụ nhận diện biển báo.',
      );
    }
  }

  async getChatStream(question: string, chatHistory: any[]): Promise<Readable> {
    try {
      const response = await lastValueFrom(
        this.httpService.post(
          this.chatUrl,
          { question, chat_history: chatHistory },
          { responseType: 'stream' },
        ),
      );
      return response.data;
    } catch (error) {
      // Trả về stream thông báo lỗi
      const errStream = new Readable();
      errStream.push(
        `data: {"type": "error", "content": "Lỗi kết nối AI Service: ${error.message}"}\n\n`,
      );
      errStream.push(null);
      return errStream;
    }
  }
}
