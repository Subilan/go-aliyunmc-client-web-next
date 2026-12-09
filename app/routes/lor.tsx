import { useEffect, useState } from 'react';
import { redirect, useSearchParams } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import { Button, Checkbox } from '@heroui/react';
import { toast } from '~/utils/toast';
import {
	BarChart3Icon,
	MessagesSquareIcon,
	PlayIcon,
	HelpCircleIcon,
	TrophyIcon
} from 'lucide-react';
import { Form } from '~/components/form/Form';
import { Auth } from '~/utils/auth';
import { createLoader } from '~/utils/createLoader';
import { sanitizeRedirectTarget } from '~/utils/login-redirect';
import { navigate } from '~/utils/navigate';
import { resetLoginRedirect, setLoginRedirecting } from '~/utils/requests';
import { Req } from '~/utils/requests/Req';
import Dialog from '~/components/dialog';
import LoadingButton from '~/components/loading-button';
import TurnstileWidget from '~/components/turnstile';

export interface LoginPayload {
	username: string;
	password: string;
	remember: boolean;
}

export interface RegisterPayload {
	username: string;
	password: string;
	passwordConfirm: string;
}

const LOR_BACKGROUNDS = [
	'/lor-bg/lor-1.webp',
	'/lor-bg/lor-2.webp',
	'/lor-bg/lor-3.webp',
	'/lor-bg/lor-4.webp',
	'/lor-bg/lor-5.webp'
];

const BACKGROUND_INTERVAL_MS = 5000;

/** Shuffle once per page load so the rotation order stays fixed for the visit. */
function shuffleBackgrounds() {
	const list = [...LOR_BACKGROUNDS];
	for (let i = list.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[list[i], list[j]] = [list[j], list[i]];
	}
	return list;
}

const FEATURES = [
	{
		icon: PlayIcon,
		title: '一键启动游戏',
		description: '服务器自动创建、部署并启动，无需等待管理员。'
	},
	{
		icon: BarChart3Icon,
		title: '冒险数据',
		description: '游戏时长、成就、在线记录，一目了然。'
	},
	{
		icon: TrophyIcon,
		title: '玩家排行榜',
		description: '自由参与，见证活跃冒险者。'
	},
	{
		icon: MessagesSquareIcon,
		title: 'Web 聊天',
		description: '不在游戏里，也能和服务器中的伙伴聊天。'
	}
];

function BrandPanel() {
	const [backgrounds] = useState(shuffleBackgrounds);
	const [active, setActive] = useState(0);

	useEffect(() => {
		const timer = window.setInterval(() => {
			setActive(index => (index + 1) % backgrounds.length);
		}, BACKGROUND_INTERVAL_MS);
		return () => window.clearInterval(timer);
	}, [backgrounds.length]);

	return (
		<section className="relative isolate hidden min-h-[46vh] flex-col justify-start gap-8 overflow-hidden p-6 sm:p-10 lg:flex lg:min-h-dvh lg:p-12 xl:p-16">
			<div aria-hidden="true" className="absolute inset-0 -z-10">
				{backgrounds.map((src, index) => (
					<img
						key={src}
						src={src}
						alt=""
						width={1920}
						height={1080}
						loading={index === 0 ? 'eager' : 'lazy'}
						decoding="async"
						className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ease-out ${
							index === active ? 'opacity-100' : 'opacity-0'
						}`}
					/>
				))}
				<div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/20 to-transparent" />
				<div className="absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-transparent" />
			</div>

			<div className="flex items-center gap-2 text-white">
				<img
					src="/seatide-moon.svg"
					alt=""
					width={24}
					height={24}
					className="size-6 shrink-0"
					style={{ imageRendering: 'pixelated' }}
				/>
				<span className="font-minecraft text-lg leading-none tracking-tight">SEATiDE</span>
				<span aria-hidden="true" className="h-3.5 w-px bg-white/30" />
				<span className="text-sm font-medium leading-none text-white/70">玩家中心</span>
			</div>

			<div className="w-full">
				<h1 className="max-w-lg font-minecraft-sc text-[1.75rem] leading-[1.5] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)] sm:text-4xl xl:text-5xl xl:leading-[1.4]">
					随时随地，
					<br />
					继续你的冒险。
				</h1>

				<div className="mt-6 grid gap-3 sm:mt-8">
					{FEATURES.map(item => {
						const Icon = item.icon;
						return (
							<div
								key={item.title}
								className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/25 p-3.5 backdrop-blur-sm sm:gap-4"
							>
								<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white">
									<Icon className="size-4" />
								</span>
								<div>
									<div className="text-sm font-medium text-white">{item.title}</div>
									<div className="mt-1 text-xs leading-relaxed text-white/70">
										{item.description}
									</div>
								</div>
							</div>
						);
					})}
				</div>
			</div>

		</section>
	);
}

function LoginForm({ setRegister }: { setRegister: () => void }) {
	const { control, handleSubmit } = useForm<LoginPayload>();
	const [searchParams] = useSearchParams();
	const redirectTarget = sanitizeRedirectTarget(searchParams.get('redirect'));
	const [loading, setLoading] = useState(false);
	const [turnstileToken, setTurnstileToken] = useState('');
	const [turnstileResetKey, setTurnstileResetKey] = useState(0);

	async function onSubmit(data: LoginPayload) {
		if (!turnstileToken) {
			toast.warning('请先完成人机验证');
			return;
		}

		setLoading(true);
		const { error } = await Req.login(
			data.username,
			data.password,
			data.remember,
			turnstileToken
		);
		setLoading(false);
		setTurnstileToken('');
		setTurnstileResetKey(key => key + 1);
		if (error === null) {
			resetLoginRedirect();
			Auth.clearCache();
			toast.success('登录成功');
			navigate(redirectTarget);
		} else if (error === '你已经登录了') {
			// 会话可能已在其他标签页建立，而页面仍保留着登录前的访客缓存。
			// 刷新缓存后按登录成功处理，避免停留在登录页。
			resetLoginRedirect();
			Auth.clearCache();
			toast.info(error);
			navigate(redirectTarget);
		} else {
			toast.danger(error);
		}
	}

	return (
		<>
			<form id="loginForm" className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
				<Form.StringInput
					name="username"
					label="用户名"
					required
					autoComplete="username"
					control={control}
				/>
				<Form.StringInput
					name="password"
					type="password"
					label="密码"
					required
					autoComplete="current-password"
					control={control}
				/>
				<TurnstileWidget
					action="login"
					onToken={setTurnstileToken}
					resetKey={turnstileResetKey}
				/>
				<Controller
					name="remember"
					control={control}
					defaultValue={false}
					render={({ field }) => (
						<Checkbox isSelected={field.value} onChange={field.onChange}>
							<Checkbox.Content>
								<Checkbox.Control>
									<Checkbox.Indicator />
								</Checkbox.Control>
								7 天内保持登录状态
							</Checkbox.Content>
						</Checkbox>
					)}
				/>
			</form>
			<div className="mt-5 flex flex-col gap-2">
				<LoadingButton
					type="submit"
					form="loginForm"
					fullWidth
					size="lg"
					isPending={loading}
					isDisabled={loading || !turnstileToken}
				>
					登录
				</LoadingButton>
				<Button variant="ghost" fullWidth onPress={setRegister}>
					还没有账号？注册
				</Button>
			</div>
		</>
	);
}

function RegisterForm({ setLogin }: { setLogin: () => void }) {
	const { control, handleSubmit } = useForm<RegisterPayload>();
	const [loading, setLoading] = useState(false);
	const [turnstileToken, setTurnstileToken] = useState('');
	const [turnstileResetKey, setTurnstileResetKey] = useState(0);

	async function onSubmit(data: RegisterPayload) {
		if (!turnstileToken) {
			toast.warning('请先完成人机验证');
			return;
		}

		setLoading(true);
		const { error } = await Req.register(data.username, data.password, turnstileToken);
		setLoading(false);
		setTurnstileToken('');
		setTurnstileResetKey(key => key + 1);

		if (error === null) {
			toast.success('注册成功，请登录');
			setLogin();
		} else {
			toast.danger(error);
		}
	}

	return (
		<>
			<form id="registerForm" className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
				<Form.StringInput
					name="username"
					label="用户名"
					autoComplete="username"
					maxlength={12}
					minlength={4}
					required
					control={control}
				/>
				<Form.StringInput
					name="password"
					type="password"
					label="密码"
					autoComplete="new-password"
					maxlength={20}
					minlength={8}
					required
					control={control}
				/>
				<Form.StringInput
					name="passwordConfirm"
					control={control}
					label="确认密码"
					type="password"
					autoComplete="new-password"
					required
					rules={{
						validate(value, formValues) {
							if (value !== formValues.password) return '两次密码不匹配';
							return undefined;
						}
					}}
				/>
				<TurnstileWidget
					action="register"
					onToken={setTurnstileToken}
					resetKey={turnstileResetKey}
				/>
			</form>
			<div className="mt-5 flex flex-col gap-2">
				<LoadingButton
					type="submit"
					form="registerForm"
					fullWidth
					size="lg"
					isPending={loading}
					isDisabled={loading || !turnstileToken}
				>
					创建账号
				</LoadingButton>
				<Button variant="ghost" fullWidth onPress={setLogin}>
					已经有账号？登录
				</Button>
			</div>
		</>
	);
}

export const lorLoader = createLoader(async ({ request }) => {
	setLoginRedirecting();
	const redirectTarget = sanitizeRedirectTarget(
		new URL(request.url).searchParams.get('redirect')
	);
	if (await Auth.isLoggedIn()) {
		resetLoginRedirect();
		toast.info('你已经登录');
		throw redirect(redirectTarget);
	}
	resetLoginRedirect();
});

function HelpCard(props: {
	icon: typeof MessagesSquareIcon;
	title: string;
	description: string;
}) {
	const Icon = props.icon;
	return (
		<div className="rounded-xl bg-surface-secondary p-3.5">
			<Icon className="size-5 text-accent" />
			<div className="mt-2 text-sm font-medium">{props.title}</div>
			<p className="mt-1 text-xs leading-relaxed text-muted">{props.description}</p>
		</div>
	);
}

export default function Lor() {
	const [type, setType] = useState<'login' | 'register'>('login');
	const [helpOpen, setHelpOpen] = useState(false);

	return (
		<>
			<div className="grid min-h-dvh grid-cols-1 bg-background lg:grid-cols-2">
				<BrandPanel />

				<main className="lor-form-surface relative flex items-center justify-center px-5 py-12 lg:px-12">
					<div
						aria-hidden="true"
						className="hero-grid pointer-events-none absolute inset-0"
					/>
					<Button
						isIconOnly
						size="sm"
						variant="ghost"
						aria-label="了解更多"
						className="absolute right-4 top-4 sm:right-6 sm:top-6 lg:right-8 lg:top-8"
						onPress={() => setHelpOpen(true)}
					>
						<HelpCircleIcon className="size-4" />
					</Button>
					<div className="relative w-full max-w-sm">
						<h2 className="text-3xl font-semibold tracking-tight">
							{type === 'login' ? '欢迎回来' : '创建玩家账号'}
						</h2>

						<div className="mt-8">
							{type === 'login' ? (
								<LoginForm setRegister={() => setType('register')} />
							) : (
								<RegisterForm setLogin={() => setType('login')} />
							)}
						</div>
					</div>
				</main>
			</div>

			<Dialog
				open={helpOpen}
				onOpenChange={setHelpOpen}
				title="关于玩家中心"
				size="xl"
				footer={
					<Button variant="tertiary" onPress={() => setHelpOpen(false)}>
						关闭
					</Button>
				}
			>
				<div className="info-prose">
					<p>
						Seatide 玩家中心是玩家在游戏外访问服务器的专属平台。
						所有获得白名单并绑定游戏账号的玩家，都可以使用下面的全部功能。
					</p>
					<div className="not-prose grid gap-3 sm:grid-cols-3">
						<HelpCard
							icon={MessagesSquareIcon}
							title="Web 聊天"
							description="无需进入服务器，即可与游戏内玩家交流。"
						/>
						<HelpCard
							icon={PlayIcon}
							title="一键启动"
							description="服务器闲置一段时间后会自动关闭，你可以随时自行启动。"
						/>
						<HelpCard
							icon={BarChart3Icon}
							title="统计数据"
							description="查看、分享自己的游戏统计数据与排名。"
						/>
					</div>
					<h4>数据安全</h4>
					<p>
						在整个使用过程中，我们<strong>不会</strong>
						收集明文密码、IP 地址、设备标识符等额外个人信息。
						唯一使用的 Cookie 仅用于登录。
					</p>
					<h4>完整功能需要白名单</h4>
          <p>
            若要访问完整功能，你需要将你的账号与游戏名绑定，该游戏名必须已经获取白名单。若未绑定或未获得白名单，将只能使用基础功能（如查看排行榜）。
          </p>
          <h4>同时也是论坛账号</h4>
					<p>你在此注册的账号同时也是 Seatide 论坛账号，可直接使用相同的用户名和密码登录论坛。</p>
					<h4>用户名与密码要求</h4>
					<ul>
						<li>
							用户名：不与其他用户名重复，长度为 4~12 个字符，仅可包含英文字母、数字、下划线。
						</li>
						<li>密码：长度为 8~20 个字符，必须同时包含英文字母和数字。</li>
					</ul>
				</div>
			</Dialog>
		</>
	);
}
