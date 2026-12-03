import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

const WAIT_MS = 20_000;

const { values } = parseArgs({
  options: {
    story: { type: 'string' },
    path: { type: 'string' },
    name: { type: 'string' },
    ready: { type: 'string' },
    viewport: { type: 'string', default: '1440x900' },
    locale: { type: 'string', default: 'ko' },
    port: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  },
});

if (values.help) {
  console.log(`npm run pr:capture -- (--story <ID> | --path <경로> --ready <선택자>) --name <이름>
  [--viewport <너비>x<높이>] [--locale ko|en] [--port <포트>]
  기본값은 1440x900, ko, 앱 3000/Storybook 6006임.`);
} else {
  try {
    await capture(values);
  } catch (error) {
    console.error(`촬영 실패 — ${error.message}`);
    process.exitCode = 1;
  }
}

async function capture(options) {
  const { story, path, name, ready, locale } = options;
  if (
    Boolean(story) === Boolean(path) ||
    (path && !ready) ||
    (story && ready)
  ) {
    throw new Error(
      '--story <ID> 또는 --path <경로> --ready <선택자>를 지정해야 합니다.',
    );
  }
  if (!name || !/^[a-z0-9][a-z0-9_-]*$/i.test(name)) {
    throw new Error(
      '--name에는 영문·숫자로 시작하는 영문·숫자·하이픈·밑줄 이름을 사용하세요.',
    );
  }
  if (!['ko', 'en'].includes(locale)) {
    throw new Error('--locale은 ko 또는 en이어야 합니다.');
  }
  const size = /^(\d+)x(\d+)$/.exec(options.viewport);
  const [width, height] = size ? size.slice(1).map(Number) : [];
  if (
    ![width, height].every((value) => Number.isSafeInteger(value) && value > 0)
  ) {
    throw new Error('--viewport에는 양의 정수 너비x높이를 지정하세요.');
  }

  const port = options.port ?? (story ? '6006' : '3000');
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65_535) {
    throw new Error('--port에는 유효한 로컬 포트 번호를 지정하세요.');
  }
  const server = new URL(`http://localhost:${port}/`);
  const target = story ? new URL('iframe.html', server) : new URL(path, server);
  if (path && (!path.startsWith('/') || target.origin !== server.origin)) {
    throw new Error('--path에는 로컬 앱의 /로 시작하는 경로를 지정하세요.');
  }
  if (story) {
    const response = await fetch(new URL('index.json', server), {
      signal: AbortSignal.timeout(WAIT_MS),
    }).catch((error) => {
      throw new Error(
        `Storybook 색인을 읽을 수 없습니다 (${server}) — ${error.cause?.message ?? error.message}`,
      );
    });
    if (!response.ok) {
      throw new Error(`Storybook 색인 응답이 HTTP ${response.status}입니다.`);
    }
    const { entries } = await response.json();
    if (
      !Object.hasOwn(entries ?? {}, story) ||
      entries[story].type !== 'story'
    ) {
      throw new Error(`Storybook 색인에 Story '${story}'가 없습니다.`);
    }
    target.search = new URLSearchParams({ id: story, viewMode: 'story' });
  }

  const browser = await chromium.launch();
  let png;
  try {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      locale,
    });
    const page = await context.newPage();
    if (story) await observeStory(page, story);

    const response = await page.goto(target.href, { timeout: WAIT_MS });
    if (!response?.ok() || new URL(page.url()).origin !== server.origin) {
      throw new Error(
        `로컬 페이지를 열지 못했습니다 (${response?.status() ?? '응답 없음'}) — ${target}`,
      );
    }
    if (story) {
      await page.waitForFunction(() => window.prCaptureStoryResult, null, {
        timeout: WAIT_MS,
      });
      const result = await page.evaluate(() => window.prCaptureStoryResult);
      if (result !== 'success')
        throw new Error(`Story '${story}'의 렌더링 또는 play가 실패했습니다.`);
    } else {
      await page
        .locator(ready)
        .first()
        .waitFor({ state: 'visible', timeout: WAIT_MS });
    }
    await page.waitForFunction(() => document.fonts.status === 'loaded', null, {
      timeout: WAIT_MS,
    });
    png = await page.screenshot({
      type: 'png',
      animations: 'disabled',
      timeout: WAIT_MS,
    });
  } finally {
    await browser.close();
  }

  // 실행마다 새 디렉터리를 사용해 이전 결과나 동시 촬영 결과와 섞이지 않게 함.
  const outputRoot = '.pr-artifacts';
  await mkdir(outputRoot, { recursive: true });
  const run = await mkdtemp(join(outputRoot, 'capture-'));
  const output = `${outputRoot}/${basename(run)}/${name}.png`;
  await writeFile(output, png);
  console.log(output);
}

async function observeStory(page, storyId) {
  await page.addInitScript((expectedId) => {
    // Storybook 10이 iframe을 초기화할 때 채널을 설치함. 첫 렌더 전에 구독함.
    Object.defineProperty(window, '__STORYBOOK_ADDONS_CHANNEL__', {
      configurable: true,
      set(channel) {
        Object.defineProperty(window, '__STORYBOOK_ADDONS_CHANNEL__', {
          value: channel,
          writable: true,
          configurable: true,
        });
        channel.on('playFunctionThrewException', () => {
          window.prCaptureStoryResult = 'error';
        });
        channel.on('storyFinished', ({ storyId, status }) => {
          if (storyId === expectedId) window.prCaptureStoryResult ??= status;
        });
      },
    });
  }, storyId);
}
