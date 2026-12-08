import { Outlet } from 'react-router';
import { useEffect, useState } from 'react';
import { Auth } from '~/utils/auth';
import { UserContext } from '~/contexts/user';
import { McTranslationContext } from '~/contexts/mctranslations';
import { getMcTranslations } from '~/utils/requests/mc-translation';
import { createLoader } from '~/utils/createLoader';
import { PlayerNavbar } from '~/components/navbar';
import Footer from '~/footer';
import type { McTranslation } from '~/types/McTranslations';
import { buildLoginPath } from '~/utils/login-redirect';
import { redirect } from 'react-router';

export const appLoader = createLoader(async ({ request }) => {
	const user = await Auth.getUser();
	if (!user) {
		throw redirect(buildLoginPath(request.url));
	}
	return { user };
});

export default function AppLayout() {
	const { user } = appLoader.get();
	const [mctranslations, setMcTranslations] = useState<McTranslation | null>(null);

	useEffect(() => {
		getMcTranslations().then(setMcTranslations);
	}, []);

	return (
		<UserContext.Provider value={user}>
			<McTranslationContext.Provider value={mctranslations}>
				<div className="flex min-h-dvh flex-col">
					<PlayerNavbar />
					<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:pt-10">
						<Outlet />
					</main>
					<Footer />
				</div>
			</McTranslationContext.Provider>
		</UserContext.Provider>
	);
}