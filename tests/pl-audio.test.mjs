import test from 'node:test';
import assert from 'node:assert/strict';
import { recoveryAudio } from '../public/assets/tools/pl-audio.js';
test('audio resumes on explicit activation and emits two complete audible pulses', async () => {
  const events = [];
  let instances = 0;
  class Context {
    constructor() {
      instances++;
      this.state = 'suspended';
      this.currentTime = 10;
      this.destination = {};
    }
    async resume() {
      events.push('resume');
      this.state = 'running';
    }
    createOscillator() {
      return {
        frequency: {},
        connect() {},
        disconnect() {},
        start(t) {
          events.push(['start', t]);
        },
        stop(t) {
          events.push(['stop', t]);
        },
      };
    }
    createGain() {
      return {
        gain: {
          setValueAtTime(v, t) {
            events.push(['gain', v, t]);
          },
          linearRampToValueAtTime() {},
        },
        connect() {},
        disconnect() {},
      };
    }
  }
  const sound = recoveryAudio(() => Context);
  await sound.play();
  assert.equal(events[0], 'resume');
  assert.deepEqual(
    events.filter((e) => e[0] === 'start'),
    [
      ['start', 10],
      ['start', 10.3],
    ],
  );
  assert.equal(events.filter((e) => e[0] === 'stop').length, 2);
  await sound.play();
  assert.equal(instances, 1);
});
test('unsupported or blocked audio produces an explicit error instead of a silent success', async () => {
  await assert.rejects(recoveryAudio(() => undefined).play(), /compatible/);
  class Blocked {
    constructor() {
      this.state = 'suspended';
    }
    async resume() {
      throw Error('blocked');
    }
  }
  await assert.rejects(recoveryAudio(() => Blocked).play(), /blocked/);
  class Suspended {
    constructor() {
      this.state = 'suspended';
    }
    async resume() {}
  }
  await assert.rejects(recoveryAudio(() => Suspended).play(), /no ha activado/);
});
