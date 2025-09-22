// Mock SMS service for MVP - simulates incoming messages

interface Message {
  id: number;
  text: string;
  sender: string;
  timestamp: Date;
}

interface AlertData {
  message: Message;
  isToxic: boolean;
  keywordsFound: string[];
}

type Callback = (alertData: AlertData) => void;

class SMSSimulator {
  private toxicKeywords: string[];
  private incomingMessages: Message[];
  private intervalId: ReturnType<typeof setInterval> | null;

  constructor() {
    this.toxicKeywords = [
      'threat', 'danger', 'harm', 'attack', 'stalk', 'follow',
      'creep', 'pervert', 'assault', 'rape', 'kill'
    ];
    this.incomingMessages = [
      { id: 1, text: 'Hey, just checking in', sender: '+1234567890', timestamp: new Date() },
      { id: 2, text: 'You should be careful walking alone at night', sender: '+0987654321', timestamp: new Date() },
      { id: 3, text: 'I know where you live threat', sender: '+1122334455', timestamp: new Date() },
      { id: 4, text: 'See you tomorrow for coffee', sender: '+1234567890', timestamp: new Date() },
      { id: 5, text: 'How was your day?', sender: '+15556667777', timestamp: new Date() },
      { id: 6, text: 'Meeting at 3pm tomorrow?', sender: '+14445556666', timestamp: new Date() },
    ];
    this.intervalId = null;
  }

  // Simulate scanning incoming SMS - SLOWED DOWN
  async scanForThreats(callback: Callback): Promise<void> {
    // Clear any existing interval
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

    // Simulate real-time scanning - MUCH SLOWER
    this.intervalId = setInterval(() => {
      // Only 20% chance of checking for a message
      if (Math.random() > 0.8) {
        const randomMessage = this.incomingMessages[Math.floor(Math.random() * this.incomingMessages.length)];
        
        const isToxic = this.toxicKeywords.some(keyword => 
          randomMessage.text.toLowerCase().includes(keyword.toLowerCase())
        );

        // Only trigger alert on toxic messages AND only 50% of the time
        if (isToxic && Math.random() > 0.5) {
          console.log('Toxic message detected:', randomMessage.text);
          callback({
            message: { ...randomMessage, timestamp: new Date() }, // Fresh timestamp
            isToxic: true,
            keywordsFound: this.toxicKeywords.filter(keyword => 
              randomMessage.text.toLowerCase().includes(keyword.toLowerCase())
            )
          });
        }
      }
    }, 60000); // Check every 60 seconds (1 minute) - MUCH SLOWER
  }

  // Stop scanning
  stopScanning(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // Manual trigger for demo purposes
  triggerDemoAlert(callback: Callback): void {
    // Find a toxic message for demo
    const toxicMessage = this.incomingMessages.find(msg => 
      this.toxicKeywords.some(keyword => 
        msg.text.toLowerCase().includes(keyword.toLowerCase())
      )
    );

    if (toxicMessage) {
      callback({
        message: { ...toxicMessage, timestamp: new Date() },
        isToxic: true,
        keywordsFound: this.toxicKeywords.filter(keyword => 
          toxicMessage.text.toLowerCase().includes(keyword.toLowerCase())
        )
      });
    }
  }

  // Get all messages (for demo purposes)
  getAllMessages(): Message[] {
    return this.incomingMessages;
  }

  // Add a new mock message
  addMessage(text: string, sender: string = '+1234567890'): Message {
    const newMessage: Message = {
      id: Date.now(),
      text,
      sender,
      timestamp: new Date()
    };
    this.incomingMessages.push(newMessage);
    return newMessage;
  }
}

export default new SMSSimulator();