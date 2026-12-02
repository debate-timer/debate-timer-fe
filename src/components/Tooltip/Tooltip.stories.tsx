import { type ReactNode } from 'react';
import { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import {
  IoAlarmSharp,
  IoPlay,
  IoRefresh,
  IoSettingsSharp,
  IoSwapHorizontal,
} from 'react-icons/io5';
import IconButton from '../IconButton/IconButton';
import Tooltip, { type TooltipPlacement } from './Tooltip';

interface DockTooltipItem {
  label: string;
  shortcut: string;
  icon: ReactNode;
}

interface EdgeTooltipItem {
  id: string;
  label: string;
  content: string;
  placement: TooltipPlacement;
  positionClass: string;
}

const CENTERED_PREVIEW_CLASS = 'flex min-h-40 items-center justify-center p-12';

const DOCK_TOOLTIP_ITEMS: DockTooltipItem[] = [
  {
    label: '재생',
    shortcut: 'Space',
    icon: <IoPlay aria-hidden="true" />,
  },
  {
    label: '초기화',
    shortcut: 'R',
    icon: <IoRefresh aria-hidden="true" />,
  },
  {
    label: '답변 시간',
    shortcut: 'Shift',
    icon: <IoAlarmSharp aria-hidden="true" />,
  },
  {
    label: '진영 전환',
    shortcut: 'Enter',
    icon: <IoSwapHorizontal aria-hidden="true" />,
  },
];

const EDGE_TOOLTIP_ITEMS: EdgeTooltipItem[] = [
  {
    id: 'top-left',
    label: '좌상단 모서리 버튼',
    content: '좌상단 경계 클램핑 및 하단 자동 반전 확인',
    placement: 'top',
    positionClass: 'top-2 left-2',
  },
  {
    id: 'top-right',
    label: '우상단 모서리 버튼',
    content: '우상단 경계 클램핑 및 하단 자동 반전 확인',
    placement: 'top',
    positionClass: 'top-2 right-2',
  },
  {
    id: 'bottom-left',
    label: '좌하단 모서리 버튼',
    content: '좌하단 경계 클램핑 및 상단 자동 반전 확인',
    placement: 'bottom',
    positionClass: 'bottom-2 left-2',
  },
  {
    id: 'bottom-right',
    label: '우하단 모서리 버튼',
    content: '우하단 경계 클램핑 및 상단 자동 반전 확인',
    placement: 'bottom',
    positionClass: 'bottom-2 right-2',
  },
];

const MOBILE_VIEWPORT_CONFIG: Pick<Story, 'parameters' | 'globals'> = {
  parameters: {
    layout: 'fullscreen',
    docs: { story: { inline: false, iframeHeight: 320 } },
    viewport: {
      options: {
        mobile375: {
          name: '375 × 667',
          styles: { width: '375px', height: '667px' },
          type: 'mobile',
        },
      },
    },
  },
  globals: { viewport: { value: 'mobile375', isRotated: false } },
};

const META: Meta<typeof Tooltip> = {
  title: 'Components/Tooltip',
  component: Tooltip,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: {
    content: '타이머 재생',
    placement: 'top',
    disabled: false,
    children: (
      <IconButton
        variant="neutral"
        aria-label="타이머 재생"
        icon={<IoPlay aria-hidden="true" />}
      />
    ),
  },
  argTypes: {
    placement: { control: 'select', options: ['top', 'bottom'] },
    children: { control: false },
  },
  render: (args) => (
    <div className={CENTERED_PREVIEW_CLASS}>
      <Tooltip {...args} />
    </div>
  ),
};

export default META;
type Story = StoryObj<typeof Tooltip>;

export const Default: Story = {};

export const WithShortcut: Story = {
  render: () => (
    <div className="flex min-h-40 items-center justify-center gap-3 p-12">
      {DOCK_TOOLTIP_ITEMS.map((item) => (
        <Tooltip
          key={item.label}
          content={item.label}
          shortcut={item.shortcut}
          placement="top"
        >
          <IconButton
            variant="neutral"
            shape="squircle"
            aria-label={item.label}
            icon={item.icon}
          />
        </Tooltip>
      ))}
    </div>
  ),
};

export const BottomPlacement: Story = {
  args: {
    content: '환경 설정',
    placement: 'bottom',
    children: (
      <IconButton
        variant="neutral"
        aria-label="환경 설정"
        icon={<IoSettingsSharp aria-hidden="true" />}
      />
    ),
  },
};

export const DisabledTrigger: Story = {
  args: {
    content: '진행 중에는 초기화할 수 없습니다',
    placement: 'top',
    children: (
      <IconButton
        variant="neutral"
        disabled
        aria-label="초기화"
        icon={<IoRefresh aria-hidden="true" />}
      />
    ),
  },
};

export const ViewportEdges: Story = {
  parameters: {
    layout: 'fullscreen',
    docs: { story: { inline: false, iframeHeight: 360 } },
  },
  render: () => (
    <div className="relative h-dvh w-full">
      {EDGE_TOOLTIP_ITEMS.map((item) => (
        <div key={item.id} className={`absolute ${item.positionClass}`}>
          <Tooltip content={item.content} placement={item.placement}>
            <IconButton
              variant="neutral"
              aria-label={item.label}
              icon={<IoSettingsSharp aria-hidden="true" />}
            />
          </Tooltip>
        </div>
      ))}
    </div>
  ),
};

export const LongContent: Story = {
  ...MOBILE_VIEWPORT_CONFIG,
  args: {
    content:
      '긴 한국어 안내 문구와 longer English tooltip description text가 375px 좁은 화면에서도 화면 밖으로 잘리지 않고 자연스럽게 줄바꿈되는지 확인합니다.',
    shortcut: 'Ctrl+Shift+Space',
    placement: 'top',
    children: (
      <IconButton
        variant="neutral"
        aria-label="긴 안내 문구 확인"
        icon={<IoAlarmSharp aria-hidden="true" />}
      />
    ),
  },
  render: (args) => (
    <div className="flex min-h-80 items-center justify-center p-6">
      <Tooltip {...args} />
    </div>
  ),
};

export const KeyboardAndEscapeInteraction: Story = {
  args: {
    content: '재생',
    shortcut: 'Space',
    placement: 'top',
    children: (
      <IconButton
        variant="neutral"
        aria-label="재생"
        icon={<IoPlay aria-hidden="true" />}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole('button', { name: '재생' });

    if (canvasElement.ownerDocument.activeElement instanceof HTMLElement) {
      canvasElement.ownerDocument.activeElement.blur();
    }

    await userEvent.tab();
    expect(trigger).toHaveFocus();

    const tooltip = await body.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('재생');
    expect(tooltip).toHaveTextContent('(Space)');

    await userEvent.keyboard('{Escape}');
    expect(body.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  },
};
