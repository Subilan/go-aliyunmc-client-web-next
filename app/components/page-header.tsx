import { useState, type ReactNode } from 'react';
import { Button } from '@heroui/react';
import { InfoIcon } from 'lucide-react';
import Dialog from '~/components/dialog';

export default function PageHeader(props: {
	icon?: ReactNode;
	title: ReactNode;
	actions?: ReactNode;
	info?: ReactNode;
}) {
	const [infoOpen, setInfoOpen] = useState(false);

	return (
		<>
			<div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
				<div className="flex min-w-0 items-center gap-2">
					{props.icon && (
						<span
							className="shrink-0 text-accent [&_svg]:size-8 sm:[&_svg]:size-9"
							aria-hidden="true"
						>
							{props.icon}
						</span>
					)}
					<h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
						{props.title}
					</h1>
					{props.info && (
						<Button
							isIconOnly
							size="sm"
							variant="ghost"
							aria-label="了解更多"
							onPress={() => setInfoOpen(true)}
						>
							<InfoIcon className="size-4" />
						</Button>
					)}
				</div>
				{props.actions && <div className="flex items-center gap-2">{props.actions}</div>}
			</div>

			{props.info && (
				<Dialog
					open={infoOpen}
					onOpenChange={setInfoOpen}
					title={props.title}
					size="lg"
					footer={
						<Button variant="tertiary" onPress={() => setInfoOpen(false)}>
							关闭
						</Button>
					}
				>
					<div className="info-prose">{props.info}</div>
				</Dialog>
			)}
		</>
	);
}