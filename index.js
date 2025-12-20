require('dotenv').config();
const { connectToServers } = require('./src/websocket');

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Nieobsłużone odrzucenie Promise:', reason);
  console.error('Promise:', promise);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Nieobsłużony wyjątek:', error);
});

let currentConnection = null;
let reconnectAttempt = 0;
let isShuttingDown = false;
const MAX_RECONNECT_ATTEMPTS = 10;

async function connect() {
  if (isShuttingDown) return;

  try {
    // Clean up existing connection if any
    if (currentConnection && currentConnection.cleanup) {
      currentConnection.cleanup();
    }

    currentConnection = await connectToServers(() => {
      // This callback is called when the WebSocket closes
      if (isShuttingDown) return;

      console.log('Połączenie WebSocket zamknięte, ponowne łączenie z nowym SID...');

      if (reconnectAttempt < MAX_RECONNECT_ATTEMPTS) {
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempt), 30000);
        reconnectAttempt++;
        console.log(`Próba ponownego połączenia ${reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS} za ${delay}ms`);

        setTimeout(() => connect(), delay);
      } else {
        console.error('Przekroczono maksymalną liczbę prób ponownego połączenia');
        process.exit(1);
      }
    });

    console.log('Połączono z serwerami Tipply');
    reconnectAttempt = 0; // Reset counter on successful connection
  } catch (error) {
    console.error('błąd połączenia:', error);

    if (reconnectAttempt < MAX_RECONNECT_ATTEMPTS) {
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempt), 30000);
      reconnectAttempt++;
      console.log(`Próba ponownego połączenia ${reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS} za ${delay}ms`);

      setTimeout(() => connect(), delay);
    } else {
      console.error('Przekroczono maksymalną liczbę prób połączenia');
      process.exit(1);
    }
  }
}

// Handle shutdown signals
process.on('SIGINT', () => {
  console.log('Otrzymano SIGINT, zamykanie...');
  isShuttingDown = true;
  if (currentConnection && currentConnection.cleanup) {
    currentConnection.cleanup();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Otrzymano SIGTERM, zamykanie...');
  isShuttingDown = true;
  if (currentConnection && currentConnection.cleanup) {
    currentConnection.cleanup();
  }
  process.exit(0);
});

// Start the connection
connect();
