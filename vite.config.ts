import {
  defineConfig as defineViteConfig,
  loadEnv,
  mergeConfig,
  type PluginOption,
} from 'vite';
import {
  defaultExclude,
  defineConfig as defineVitestConfig,
} from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import { buildApiPreconnectTags } from './src/util/apiPreconnect.ts';

const viteConfig = defineViteConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isProductionBuild = mode === 'production';
  const hasSentryAuth =
    !!env.SENTRY_AUTH_TOKEN && !!env.SENTRY_ORG && !!env.SENTRY_PROJECT;
  const shouldUploadSourcemaps = isProductionBuild && hasSentryAuth;
  const plugins: PluginOption[] = [
    react(),
    tailwindcss(),
    {
      name: 'debate-timer-api-preconnect',
      transformIndexHtml() {
        return buildApiPreconnectTags(env.VITE_API_BASE_URL);
      },
    },
  ];

  if (shouldUploadSourcemaps) {
    plugins.push(
      sentryVitePlugin({
        authToken: env.SENTRY_AUTH_TOKEN,
        org: env.SENTRY_ORG,
        project: env.SENTRY_PROJECT,
        telemetry: false,
        sourcemaps: {
          filesToDeleteAfterUpload: 'dist/**/*.map',
        },
      }),
    );
  }

  return {
    base: env.VITE_BASE_PATH || '/',
    plugins,
    optimizeDeps: {
      // Storybook 빌드 산출물이 앱 개발 서버의 의존성 탐색에 섞이지 않도록 함.
      entries: ['**/*.html', '!storybook-static/**'],
    },
    build: {
      // 도구 기본값과 관계없이 제품의 지원 브라우저 범위를 유지함.
      target: ['chrome111', 'safari16.4', 'firefox128'],
      sourcemap: shouldUploadSourcemaps ? 'hidden' : false,
    },
    server: {
      proxy: {
        '/api': {
          target: env.VITE_API_BASE_URL,
          rewrite: (path: string) => path.replace(/^\/api/, ''),
          changeOrigin: true,
          ws: true,
        },
      },
      port: 3000,
    },
    define: {
      // global을 window로 정의하여 sockjs-client의 참조 오류 해결
      global: 'window',
    },
  };
});

const NODE_TEST_FILES = [
  'src/apis/sockets/error.test.ts',
  'src/apis/sockets/util.test.ts',
  'src/components/Tooltip/tooltipPosition.test.ts',
  'src/components/TranscriptDetail/transcriptFormatting.test.ts',
  'src/constants/patch_note.test.ts',
  'src/constants/urls.test.ts',
  'src/page/AudienceSharePage/error.test.ts',
  'src/page/AudienceSharePage/hooks/AudienceScreenState.test.ts',
  'src/page/AudienceSharePage/hooks/EventInterpreter.test.ts',
  'src/page/AudienceSharePage/hooks/getNetworkDelayMs.test.ts',
  'src/page/LandingPage/constants/landingSteps.test.ts',
  'src/page/LandingPage/constants/usingOrganizations.test.ts',
  'src/page/TimerPage/buildTimerPayloadForShare.test.ts',
  'src/page/TimerPage/getRemainingTimeForShare.test.ts',
  'src/page/TimerPage/shouldReuseSpeakingTime.test.ts',
  'src/util/apiPreconnect.test.ts',
  'src/util/formatting.test.ts',
  'src/util/headerNavigation.test.ts',
  'src/util/jwt.test.ts',
  'src/util/localizedAsset.test.ts',
  'src/util/micLevel.test.ts',
  'src/util/recordingJoinLink.test.ts',
  'src/util/recordingQuality.test.ts',
  'src/util/recordingQualityMeter.test.ts',
  'src/util/settingsController.test.ts',
  'src/util/timerBackground.test.ts',
  'src/util/timerControlSettings.test.ts',
  'src/util/transcriptStatus.test.ts',
  'src/util/turnRecording.test.ts',
];

const vitestConfig = defineVitestConfig({
  test: {
    globals: true,
    forceRerunTriggers: [
      '**/{vite,vitest}.config.*',
      '**/package.json',
      '**/package-lock.json',
      '**/.node-version',
      '**/setup.ts',
      '**/src/i18n.ts',
      '**/src/mocks/**',
      '**/public/locales/**',
    ],
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: NODE_TEST_FILES,
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          exclude: [...defaultExclude, ...NODE_TEST_FILES],
          setupFiles: ['./setup.ts'],
        },
      },
    ],
  },
});

export default defineViteConfig((configEnv) => {
  return mergeConfig(viteConfig(configEnv), vitestConfig);
});
