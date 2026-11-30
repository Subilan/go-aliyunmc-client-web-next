import { useState } from 'react';
import { redirect, useSearchParams } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import {
	Button,
	Card,
	Checkbox,
	Chip
} from '@heroui/react';
import {
	BarChart3Icon,
	MessagesSquareIcon,
	PlayIcon,
	SparklesIcon,
	HelpCircleIcon,
	Waves
} from 'lucide-react';
import { Form } from '~/components/form/Form';
import { Toast } from '~/root';
import { Auth } from '~/utils/auth';
import { createLoader } from '~/utils/createLoader';
import { sanitizeRedirectTarget } from '~/utils/login-redirect';
import { navigate } from '~/utils/navigate';
import { resetLoginRedirect, setLoginRedirecting } from '~/utils/requests';
import { Req } from '~/utils/requests/Req';
import Dialog from '~/components/dialog';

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

function BrandPanel() {
	const features = [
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
			icon: MessagesSquareIcon,
			title: 'Web 聊天',
			description: '不在游戏里，也能和服务器中的伙伴聊天。'
		}
	];

	return (
		<div>
			<div className="mb-8 flex items-center gap-3">
				<span className="grid size-11 place-items-center rounded-2xl bg-accent text-accent-foreground shadow-sm">
					<Waves className="size-6" />
				</span>
				<div>
					<div className="font-minecraft text-2xl leading-none">Seatide</div>
					<div className="mt-1 text-[10px] font-medium uppercase tracking-[0.24em] text-muted">
						Player Hub
					</div>
				</div>
			</div>

			<Chip size="sm" variant="soft" color="accent">
				<SparklesIcon className="size-3.5" />
				属于玩家的服务器中心
			</Chip>
			<h1 className="mt-5 max-w-md text-4xl font-semibold leading-[1.15] tracking-tight">
				随时启航，
				<br />
				继续你的冒险。
			</h1>
			<p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
				登录 Seatide 玩家中心，一键启动服务器，查看自己的游戏数据，与伙伴保持联系。
			</p>

			<div className="mt-8 space-y-3">
				{features.map(item => {
					const Icon = item.icon;
					return (
						<div key={item.title} className="flex items-start gap-3">
							<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-secondary text-accent">
								<Icon className="size-4" />
							</span>
							<div>
								<div className="text-sm font-medium">{item.title}</div>
								<div className="text-xs leading-relaxed text-muted">{item.description}</div>
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
}

function LoginForm({ setRegister }: { setRegister: () => void }) {
	const { control, handleSubmit } = useForm<LoginPayload>();
	const [searchParams] = useSearchParams();
	const redirectTarget = sanitizeRedirectTarget(searchParams.get('redirect'));
	const [loading, setLoading] = useState(false);

	async function onSubmit(data: LoginPayload) {
		setLoading(true);
		const { error } = await Req.login(data.username, data.password, data.remember);
		setLoading(false);
		if (error === null) {
			resetLoginRedirect();
			Auth.clearCache();
			Toast.success('登录成功');
			navigate(redirectTarget);
		} else {
			Toast.error(error);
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
				<Button type="submit" form="loginForm" fullWidth size="lg" isPending={loading}>
					登录
				</Button>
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

	async function onSubmit(data: RegisterPayload) {
		setLoading(true);
		const { error } = await Req.register(data.username, data.password);
		setLoading(false);

		if (error === null) {
			Toast.success('注册成功，请登录');
			setLogin();
		} else {
			Toast.error(error);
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
			</form>
			<div className="mt-5 flex flex-col gap-2">
				<Button type="submit" form="registerForm" fullWidth size="lg" isPending={loading}>
					创建账号
				</Button>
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
		Toast.info('你已经登录');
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
			<div className="relative flex min-h-dvh flex-col overflow-hidden">
				<div className="hero-surface absolute inset-0" />
				<div className="hero-grid pointer-events-none absolute inset-0" />

				<div className="relative mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 py-10 lg:grid-cols-[1fr_0.9fr] lg:px-8">
					<div className="hidden lg:block">
						<BrandPanel />
					</div>

					<div className="mx-auto w-full max-w-md">
						<div className="mb-6 flex items-center justify-center gap-2 lg:hidden">
							<span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground">
								<Waves className="size-5" />
							</span>
							<span className="font-minecraft text-xl">Seatide</span>
						</div>

						<Card className="shadow-xl">
							<Card.Content className="p-6 sm:p-8">
								<div className="flex items-start justify-between gap-3">
									<div>
										<h2 className="text-2xl font-semibold tracking-tight">
											{type === 'login' ? '欢迎回来' : '创建玩家账号'}
										</h2>
										<p className="mt-1 text-sm text-muted">
											{type === 'login'
												? '登录后即可启动游戏并查看你的冒险数据。'
												: '注册后绑定游戏名，即可使用全部功能。'}
										</p>
									</div>
									{type === 'register' && (
										<Button
											isIconOnly
											size="sm"
											variant="ghost"
											aria-label="了解更多"
											onPress={() => setHelpOpen(true)}
										>
											<HelpCircleIcon className="size-4" />
										</Button>
									)}
								</div>

								<div className="mt-6">
									{type === 'login' ? (
										<LoginForm setRegister={() => setType('register')} />
									) : (
										<RegisterForm setLogin={() => setType('login')} />
									)}
								</div>
							</Card.Content>
						</Card>

						<p className="mt-5 text-center text-xs leading-relaxed text-muted">
							使用 Seatide 玩家中心即表示你同意遵守服务器规则。
							<br />
							我们不会收集登录凭据之外的任何个人信息。
						</p>
					</div>
				</div>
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
							description="服务器闲置会自动关闭，你可以随时自行启动。"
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
						唯一使用的 Cookie 仅用于登录。请确保在 HTTPS 安全连接下访问。
					</p>
					<h4>白名单</h4>
					<p>
						注册后需要绑定已获得白名单的游戏名，才能启动游戏、使用聊天和查看个人统计。
						未绑定前仍然可以登录并浏览排行榜。
					</p>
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