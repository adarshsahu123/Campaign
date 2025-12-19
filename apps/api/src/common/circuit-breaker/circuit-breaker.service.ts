import { Injectable, Logger } from '@nestjs/common';

/**
 * Circuit Breaker Service
 * 
 * Prevents retry storms when external services are down.
 * Opens circuit after consecutive failures, closes after recovery.
 */
@Injectable()
export class CircuitBreakerService {
  private readonly logger = new Logger(CircuitBreakerService.name);
  
  // Circuit state tracking
  private circuits: Map<string, {
    failures: number;
    lastFailureTime: Date | null;
    state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
    successCount: number;
  }> = new Map();

  // Configuration
  private readonly FAILURE_THRESHOLD = 5; // Open circuit after 5 failures
  private readonly TIMEOUT = 60000; // 1 minute before trying again
  private readonly SUCCESS_THRESHOLD = 2; // Close circuit after 2 successes

  /**
   * Execute function with circuit breaker protection
   */
  async execute<T>(
    circuitName: string,
    fn: () => Promise<T>,
    fallback?: () => Promise<T>,
  ): Promise<T> {
    const circuit = this.getCircuit(circuitName);

    // Check circuit state
    if (circuit.state === 'OPEN') {
      // Check if timeout has passed
      if (this.shouldAttemptReset(circuit)) {
        circuit.state = 'HALF_OPEN';
        circuit.successCount = 0;
        this.logger.log(`Circuit ${circuitName} moved to HALF_OPEN state`);
      } else {
        // Circuit is open, use fallback or throw
        if (fallback) {
          this.logger.warn(`Circuit ${circuitName} is OPEN, using fallback`);
          return fallback();
        }
        throw new Error(`Circuit breaker ${circuitName} is OPEN`);
      }
    }

    try {
      // Execute the function
      const result = await fn();
      
      // Success - reset failures
      this.onSuccess(circuitName, circuit);
      return result;
    } catch (error: any) {
      // Failure - increment failure count
      this.onFailure(circuitName, circuit);
      
      // Re-check circuit state after onFailure (it might have changed to OPEN)
      const updatedCircuit = this.getCircuit(circuitName);
      
      // If fallback provided, use it
      if (fallback) {
        this.logger.warn(`Circuit ${circuitName} failed (state: ${updatedCircuit.state}), using fallback`);
        return fallback();
      }
      
      throw error;
    }
  }

  /**
   * Get or create circuit
   */
  private getCircuit(circuitName: string) {
    if (!this.circuits.has(circuitName)) {
      this.circuits.set(circuitName, {
        failures: 0,
        lastFailureTime: null,
        state: 'CLOSED',
        successCount: 0,
      });
    }
    return this.circuits.get(circuitName)!;
  }

  /**
   * Check if circuit should attempt reset (timeout passed)
   */
  private shouldAttemptReset(circuit: { lastFailureTime: Date | null }): boolean {
    if (!circuit.lastFailureTime) return true;
    const timeSinceFailure = Date.now() - circuit.lastFailureTime.getTime();
    return timeSinceFailure > this.TIMEOUT;
  }

  /**
   * Handle success
   */
  private onSuccess(circuitName: string, circuit: any): void {
    if (circuit.state === 'HALF_OPEN') {
      circuit.successCount++;
      if (circuit.successCount >= this.SUCCESS_THRESHOLD) {
        circuit.state = 'CLOSED';
        circuit.failures = 0;
        circuit.successCount = 0;
        circuit.lastFailureTime = null;
        this.logger.log(`Circuit ${circuitName} CLOSED after successful recovery`);
      }
    } else {
      // Reset failures on success
      circuit.failures = 0;
      circuit.lastFailureTime = null;
    }
  }

  /**
   * Handle failure
   */
  private onFailure(circuitName: string, circuit: any): void {
    circuit.failures++;
    circuit.lastFailureTime = new Date();

    if (circuit.failures >= this.FAILURE_THRESHOLD && circuit.state !== 'OPEN') {
      circuit.state = 'OPEN';
      this.logger.warn(
        `⚠️ Circuit ${circuitName} OPENED after ${circuit.failures} failures`,
      );
    } else if (circuit.state === 'HALF_OPEN') {
      // Failed in half-open state, go back to open
      circuit.state = 'OPEN';
      circuit.successCount = 0;
      this.logger.warn(`Circuit ${circuitName} re-OPENED after failure in HALF_OPEN state`);
    }
  }

  /**
   * Get circuit status (for monitoring)
   */
  getCircuitStatus(circuitName?: string): Record<string, any> {
    if (circuitName) {
      const circuit = this.circuits.get(circuitName);
      if (!circuit) return {};
      return {
        [circuitName]: {
          state: circuit.state,
          failures: circuit.failures,
          lastFailureTime: circuit.lastFailureTime,
          successCount: circuit.successCount,
        },
      };
    }

    // Return all circuits
    const status: Record<string, any> = {};
    this.circuits.forEach((value, key) => {
      status[key] = {
        state: value.state,
        failures: value.failures,
        lastFailureTime: value.lastFailureTime,
        successCount: value.successCount,
      };
    });
    return status;
  }

  /**
   * Manually reset circuit (for admin use)
   */
  resetCircuit(circuitName: string): void {
    this.circuits.set(circuitName, {
      failures: 0,
      lastFailureTime: null,
      state: 'CLOSED',
      successCount: 0,
    });
    this.logger.log(`Circuit ${circuitName} manually reset`);
  }
}

