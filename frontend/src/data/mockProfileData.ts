import type { ProfilingSession } from '../../types/profiler';

export const mockSessionData: ProfilingSession = {
  pid: 48291,
  serviceName: 'fastapi-orders-worker',
  pythonVersion: '3.15.0 (Tachyon PEP 799 Enabled)',
  samplingOverheadPercent: 1.4,
  activeThreads: 8,
  activeAsyncTasks: 142,
  eventLoopLagP99Ms: 54.2,
  flamegraphRoot: {
    name: 'root (PID 48291)',
    value: 1000,
    children: [
      {
        name: 'asyncio.BaseEventLoop._run_once',
        value: 760,
        children: [
          {
            name: 'app.routes.orders:create_order (async)',
            value: 520,
            children: [
              {
                name: 'json.loads [BLOCKING CALL]',
                value: 390,
                children: [{ name: '_json.Scanner.iterscan', value: 390 }],
              },
              { name: 'sqlalchemy.ext.asyncio:execute', value: 130 },
            ],
          },
          { name: 'app.routes.health:ping (async)', value: 240 },
        ],
      },
      {
        name: 'ThreadPoolExecutor-0_1 (Worker)',
        value: 240,
        children: [{ name: 'app.workers.pdf:render_invoice', value: 240 }],
      },
    ],
  },
  blockers: [
    {
      id: 'blk-01',
      coroutineName: 'create_order',
      blockingFunction: 'json.loads(raw_payload)',
      fileLocation: 'app/routes/orders.py:84',
      durationMs: 52.8,
      timestamp: '2026-12-16T10:41:12Z',
      severity: 'critical',
    },
    {
      id: 'blk-02',
      coroutineName: 'sync_inventory_cache',
      blockingFunction: 'time.sleep(0.05)',
      fileLocation: 'app/services/inventory.py:41',
      durationMs: 50.1,
      timestamp: '2026-12-16T10:41:19Z',
      severity: 'critical',
    },
    {
      id: 'blk-03',
      coroutineName: 'validate_schema',
      blockingFunction: 're.findall(pattern, body)',
      fileLocation: 'app/utils/validators.py:19',
      durationMs: 24.6,
      timestamp: '2026-12-16T10:41:25Z',
      severity: 'warning',
    },
  ],
  threads: [
    {
      threadId: 1001,
      threadName: 'MainThread (asyncio-loop)',
      state: 'RUNNING',
      cpuPercent: 78.4,
      currentFrame: '_json.Scanner.iterscan',
      stackTrace: [
        'uvicorn/main.py:412 in run',
        'asyncio/base_events.py:1922 in _run_once',
        'app/routes/orders.py:84 in create_order',
        'json/__init__.py:346 in loads',
      ],
    },
    {
      threadId: 1002,
      threadName: 'ThreadPoolExecutor-0_0',
      state: 'IO_BLOCKED',
      cpuPercent: 12.1,
      currentFrame: 'socket.recv_into',
      stackTrace: [
        'concurrent/futures/thread.py:58 in run',
        'urllib3/connectionpool.py:466 in _make_request',
      ],
    },
    {
      threadId: 1003,
      threadName: 'TachyonSamplerThread',
      state: 'SLEEPING',
      cpuPercent: 1.4,
      currentFrame: 'profiling.tachyon.sample_pid',
      stackTrace: ['tachyon/sampler.py:29 in _poll_loop'],
    },
  ],
};