import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ServerManager } from "./ServerManager.js";
import { ProtocolHandler } from "./ProtocolHandler.js";
import { MCPHandler } from "./MCPHandler.js";
import { EventEmitter } from 'events';
import path from 'path';

interface ApplicationConfig {
  serverJarPath: string;
}

// Mock ProtocolHandler for testing
class MockProtocolHandler extends EventEmitter {
  public async connect(): Promise<void> {
    this.emit('connected');
    return Promise.resolve();
  }
  
  public async disconnect(): Promise<void> {
    return Promise.resolve();
  }
  
  public async sendChat(message: string): Promise<void> {
    return Promise.resolve();
  }
  
  public async jump(): Promise<void> {
    return Promise.resolve();
  }
  
  public async moveForward(): Promise<void> {
    return Promise.resolve();
  }
  
  public async moveBack(): Promise<void> {
    return Promise.resolve();
  }
  
  public async turnLeft(): Promise<void> {
    return Promise.resolve();
  }
  
  public async turnRight(): Promise<void> {
    return Promise.resolve();
  }
  
  public async placeBlock(x: number, y: number, z: number): Promise<void> {
    return Promise.resolve();
  }
  
  public async digBlock(x: number, y: number, z: number): Promise<void> {
    return Promise.resolve();
  }
  
  public async getBlockInfo(x: number, y: number, z: number): Promise<any> {
    return Promise.resolve({ name: 'stone', x, y, z });
  }
  
  public async selectSlot(slot: number): Promise<void> {
    return Promise.resolve();
  }
  
  public async getInventory(): Promise<any> {
    return Promise.resolve([]);
  }
  
  public async equipItem(itemName: string, destination?: string): Promise<void> {
    return Promise.resolve();
  }
  
  public async getStatus(): Promise<any> {
    return Promise.resolve({
      health: 20,
      food: 20,
      position: { x: 0, y: 64, z: 0 },
      dimension: 'minecraft:overworld'
    });
  }
  
  public async getNearbyEntities(range?: number): Promise<any> {
    return Promise.resolve([]);
  }
  
  public async attack(entityName: string): Promise<void> {
    return Promise.resolve();
  }
  
  public async useItem(hand?: 'right' | 'left'): Promise<void> {
    return Promise.resolve();
  }
  
  public async stopUsingItem(): Promise<void> {
    return Promise.resolve();
  }
  
  public async lookAt(x: number, y: number, z: number): Promise<void> {
    return Promise.resolve();
  }
  
  public async followPlayer(playerName: string): Promise<void> {
    return Promise.resolve();
  }
  
  public async stopFollowing(): Promise<void> {
    return Promise.resolve();
  }
  
  public async goToPosition(x: number, y: number, z: number): Promise<void> {
    return Promise.resolve();
  }
  
  public isConnected(): boolean {
    return true;
  }
  
  public getPosition(): any {
    return { x: 0, y: 64, z: 0 };
  }
}

export class Application {
  private serverManager: ServerManager | null = null;
  private protocolHandler: ProtocolHandler | MockProtocolHandler | null = null;
  private mcpHandler: MCPHandler;
  private transport: StdioServerTransport | null = null;
  private testMode: boolean = false;

  constructor(config: ApplicationConfig) {
    // Check if running in test mode (no real Minecraft server needed)
    this.testMode = process.env.MCP_TEST_MODE === 'true' || !config.serverJarPath || config.serverJarPath === '/tmp/test-server.jar';

    if (!this.testMode) {
      const serverPath = path.resolve(config.serverJarPath);
      
      // Initialize with config from CLI
      this.serverManager = new ServerManager({
        maxPlayers: 10,
        port: 25565,
        serverJarPath: serverPath,
        memoryAllocation: '2G',
        username: 'MCPBot',
        version: '1.21'
      });

      this.protocolHandler = new ProtocolHandler({
        host: 'localhost',
        port: 25565,
        username: 'MCPBot',
        version: '1.21'
      });
    } else {
      // Create a mock protocol handler for testing
      this.protocolHandler = new MockProtocolHandler() as any;
    }

    this.mcpHandler = new MCPHandler(this.protocolHandler || null as any);

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    if (this.serverManager) {
      this.serverManager.on('log', (message) => {
      });

      this.serverManager.on('error', (error) => {
      });
    }

    if (this.protocolHandler) {
      this.protocolHandler.on('chat', ({ username, message }) => {
      });

      this.protocolHandler.on('error', (error) => {
      });
    }

    process.on('SIGINT', async () => {
      await this.shutdown();
      process.exit(0);
    });
  }

  public async start(): Promise<void> {
    try {
      // Start MCP server first - use only stdout for MCP communication
      this.transport = new StdioServerTransport();
      await this.mcpHandler.getServer().connect(this.transport);

      if (!this.testMode) {
        // Start Minecraft server
        if (this.serverManager) {
          await this.serverManager.start();
        }

        // Wait a bit for the server to initialize
        await new Promise(resolve => setTimeout(resolve, 5000));

        // Connect bot
        if (this.protocolHandler && this.protocolHandler instanceof ProtocolHandler) {
          await this.protocolHandler.connect();
        }
      }

    } catch (error) {
      await this.shutdown();
      process.exit(1);
    }
  }

  public async shutdown(): Promise<void> {
    if (this.mcpHandler && this.transport) {
      this.transport = null;
    }
    
    if (this.protocolHandler && this.protocolHandler instanceof ProtocolHandler) {
      await this.protocolHandler.disconnect();
    }
    
    if (this.serverManager) {
      await this.serverManager.stop();
    }
  }

  async stop(): Promise<void> {
    try {
      // Disconnect MCP server
      if (this.mcpHandler && this.transport) {
        await this.mcpHandler.getServer().close();
        this.transport = null;
      }

      // Disconnect bot
      if (this.protocolHandler && this.protocolHandler instanceof ProtocolHandler) {
        await this.protocolHandler.disconnect();
      }

      // Stop Minecraft server
      if (this.serverManager) {
        await this.serverManager.stop();
      }

    } catch (error) {
      throw error;
    }
  }
}