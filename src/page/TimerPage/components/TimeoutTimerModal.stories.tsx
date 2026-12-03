import { Meta, StoryObj } from '@storybook/react-vite';
import { createInstance } from 'i18next';
import { useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import TimeoutTimerModal, {
  type TimeoutTimerModalProps,
} from './TimeoutTimerModal';

const STORY_I18N = createInstance();
void STORY_I18N.init({
  lng: 'ko',
  fallbackLng: 'ko',
  resources: {
    ko: { translation: {} },
    en: {
      translation: {
        '작전 시간': 'Prep Time',
        '작전 시간 닫기': 'Close Prep Time',
        '작전 시간 재생': 'Play Prep Time',
        '작전 시간 일시정지': 'Pause Prep Time',
        '작전 시간 초기화': 'Reset Prep Time',
        '-1분': '-1 min',
        '-30초': '-30 sec',
        '+30초': '+30 sec',
        '+1분': '+1 min',
        '1분 줄이기': 'Decrease by 1 minute',
        '30초 줄이기': 'Decrease by 30 seconds',
        '30초 늘리기': 'Increase by 30 seconds',
        '1분 늘리기': 'Increase by 1 minute',
      },
    },
  },
});

interface ModalPreviewProps extends TimeoutTimerModalProps {
  language: 'ko' | 'en';
}

function ModalPreview(props: ModalPreviewProps) {
  const { language, isOpen: initialIsOpen, onClose, ...modalProps } = props;
  const [isOpen, setIsOpen] = useState(initialIsOpen);
  const storyI18n = useMemo(
    () => STORY_I18N.cloneInstance({ lng: language }),
    [language],
  );

  useEffect(() => {
    setIsOpen(initialIsOpen);
  }, [initialIsOpen]);

  const handleClose = () => {
    onClose();
    setIsOpen(false);
  };

  return (
    <I18nextProvider i18n={storyI18n}>
      <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-6">
        <button
          type="button"
          aria-label={storyI18n.t('작전 시간')}
          onClick={() => setIsOpen(true)}
          className="rounded-xl bg-brand px-4 py-2 text-ui-label text-neutral-900 hover:bg-brand-hover"
        >
          {storyI18n.t('작전 시간')}
        </button>
        <TimeoutTimerModal
          {...modalProps}
          isOpen={isOpen}
          onClose={handleClose}
        />
      </div>
    </I18nextProvider>
  );
}

const meta: Meta<typeof TimeoutTimerModal> = {
  title: 'page/TimerPage/components/TimeoutTimerModal',
  component: TimeoutTimerModal,
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onClose: fn(),
    pauseRevision: 0,
    initialSeconds: 0,
  },
  parameters: {
    layout: 'fullscreen',
    language: 'ko',
    docs: { story: { inline: false, iframeHeight: 600 } },
  },
  render: function Render(args, context) {
    return (
      <ModalPreview
        {...args}
        language={context.parameters.language === 'en' ? 'en' : 'ko'}
      />
    );
  },
};

export default meta;

type Story = StoryObj<typeof TimeoutTimerModal>;

function viewport(
  width: number,
  height: number,
  language: 'ko' | 'en' = 'ko',
): Pick<Story, 'parameters' | 'globals'> {
  return {
    parameters: {
      language,
      viewport: {
        options: {
          timeoutModal: {
            name: `${width} × ${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: width < 768 ? 'mobile' : 'desktop',
          },
        },
      },
    },
    globals: { viewport: { value: 'timeoutModal', isRotated: false } },
  };
}

export const DefaultZeroSeconds: Story = {
  args: {
    initialSeconds: 0,
  },
};

export const ConfiguredReady: Story = {
  args: {
    initialSeconds: 90,
  },
};

export const ZeroReachedStaysOpen: Story = {
  args: {
    initialSeconds: 1,
  },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body);
    const playButton = await body.findByRole('button', {
      name: /작전 시간 재생|Play Prep Time/,
    });
    await userEvent.click(playButton);

    await waitFor(
      () => {
        expect(body.getByTestId('timeout-digital-display')).toHaveTextContent(
          '00:00',
        );
      },
      { timeout: 3000 },
    );

    expect(body.getByRole('dialog')).toBeInTheDocument();
    expect(args.onClose).not.toHaveBeenCalled();
  },
};

export const ShortViewport: Story = {
  args: {
    initialSeconds: 90,
  },
  ...viewport(1024, 480),
};

export const NarrowMobile: Story = {
  args: {
    initialSeconds: 90,
  },
  ...viewport(375, 667),
};

export const English: Story = {
  args: {
    initialSeconds: 90,
  },
  parameters: {
    language: 'en',
  },
};
