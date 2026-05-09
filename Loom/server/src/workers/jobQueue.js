const EventEmitter = require('events');

class JobQueue extends EventEmitter {
  constructor() {
    super();
    this.queue = [];
    this.processing = false;
  }

  enqueue(type, data) {
    const job = { type, data, attempts: 0, id: `${type}-${Date.now()}` };
    this.queue.push(job);
    console.log(`📌 Job enqueued: ${job.id}`);
    this.process();
  }

  async process() {
    if (this.processing || this.queue.length === 0) return;
    this.processing = true;

    const job = this.queue.shift();
    console.log(`⚙️  Processing job: ${job.id}`);

    try {
      const listeners = this.listeners(job.type);
      if (listeners.length === 0) {
        console.warn(`⚠️  No handler for job type: ${job.type}`);
      } else {
        await Promise.all(listeners.map((fn) => fn(job.data)));
      }
      console.log(`✅ Job done: ${job.id}`);
    } catch (err) {
      console.error(`❌ Job failed: ${job.id}`, err.message);
      if (job.attempts < 3) {
        job.attempts++;
        this.queue.push(job);
        console.log(`🔄 Re-queued (attempt ${job.attempts}): ${job.id}`);
      } else {
        console.error(`💀 Job permanently failed after 3 attempts: ${job.id}`);
      }
    } finally {
      this.processing = false;
      if (this.queue.length > 0) {
        setTimeout(() => this.process(), 100);
      }
    }
  }

  get size() {
    return this.queue.length;
  }
}

const queue = new JobQueue();
module.exports = queue;
