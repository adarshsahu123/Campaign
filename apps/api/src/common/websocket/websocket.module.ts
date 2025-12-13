import { Module, Global } from '@nestjs/common';
import { AppWebSocketGateway } from './websocket.gateway';
import { WebSocketService } from './websocket.service';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';

@Global() // Make it available everywhere
@Module({
  imports: [JwtModule, ConfigModule],
  providers: [AppWebSocketGateway, WebSocketService],
  exports: [AppWebSocketGateway, WebSocketService],
})
export class WebSocketModule {}

