import { CircleAlert, CircleCheck, Download, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { pickWithInput } from '../../lib/fs/intake.ts';
import { downloadText } from '../../lib/fs/write.ts';
import type { KitProblem } from '../../lib/kits/kit.ts';
import type { InstalledKit, Kits } from '../use-kits.ts';
import { Dialog, Switch } from './primitives.tsx';

interface InstallReport {
	readonly fileName: string;
	readonly installed: string | null;
	readonly replaced: boolean;
	readonly problems: readonly KitProblem[];
}

function componentSummary(entry: InstalledKit, replaced: boolean): string {
	if (!entry.kit) return `Can’t load: ${entry.problems[0]?.message ?? 'this kit is no longer valid'}`;
	if (replaced) return 'Built in · replaced by your installed version';
	const names = entry.kit.components.map((component) => component.name);
	const shown = names.slice(0, 4).join(', ');
	const more = names.length > 4 ? ` and ${names.length - 4} more` : '';
	return `${entry.builtIn ? 'Built in · ' : ''}${shown}${more}`;
}

export function ComponentsDialog({
	open,
	kits,
	onClose,
	onNewKit,
	onEditKit,
}: {
	readonly open: boolean;
	readonly kits: Kits;
	readonly onClose: () => void;
	/** Opens the starter kit as a new document. */
	readonly onNewKit: () => void;
	/** Opens a copy of a kit's file as a new document. */
	readonly onEditKit: (entry: InstalledKit) => void;
}) {
	const [reports, setReports] = useState<readonly InstallReport[]>([]);
	const [removing, setRemoving] = useState<string | null>(null);
	const [operationError, setOperationError] = useState<string | null>(null);
	const replacedIds = new Set(kits.list.filter((entry) => !entry.builtIn && entry.enabled).map((entry) => entry.id));

	useEffect(() => {
		if (!open) {
			setReports([]);
			setRemoving(null);
			setOperationError(null);
		}
	}, [open]);

	const installFromFiles = async () => {
		setOperationError(null);
		try {
			const files = await pickWithInput({ directory: false });
			const next: InstallReport[] = [];
			for (const file of files) {
				const outcome = await kits.install(await file.text());
				next.push(
					outcome.kit
						? { fileName: file.name, installed: outcome.kit.name, replaced: outcome.replaced, problems: [] }
						: { fileName: file.name, installed: null, replaced: false, problems: outcome.problems }
				);
			}
			if (next.length > 0) setReports(next);
		} catch {
			setOperationError('Couldn’t read the kit file. Choose the file again to retry.');
		}
	};

	return (
		<Dialog
			open={open}
			title="Components"
			description={
				<>
					Components turn MDX tags like <code className="text-[12px]">&lt;PromptBlock&gt;</code> into designed blocks. A
					kit is a Markdown file of component templates: start one with <span className="font-medium">New kit</span>, or
					choose <span className="font-medium">Create a component</span> on any tag a document can’t show yet.
				</>
			}
			onClose={onClose}
			width={560}
			footer={
				<>
					<button type="button" className="button button-ghost" onClick={onClose}>
						Close
					</button>
					<button type="button" className="button button-secondary" onClick={onNewKit}>
						New kit
					</button>
					<button type="button" className="button button-primary" onClick={() => void installFromFiles()}>
						Install from file…
					</button>
				</>
			}
		>
			<div role="alert" className="text-[12px] text-danger text-pretty">
				{operationError ?? kits.error}
			</div>
			{reports.length > 0 ? (
				<div className="mb-3 flex flex-col gap-2" role="status">
					{reports.map((report) => (
						<div
							key={report.fileName}
							className={
								report.installed
									? 'flex items-start gap-2 rounded-[10px] bg-surface px-3 py-2.5 text-[12px]'
									: 'flex items-start gap-2 rounded-[10px] bg-danger-soft px-3 py-2.5 text-[12px]'
							}
						>
							{report.installed ? (
								<CircleCheck className="mt-px size-4 shrink-0 text-success" aria-hidden />
							) : (
								<CircleAlert className="mt-px size-4 shrink-0 text-danger" aria-hidden />
							)}
							<div className="min-w-0 flex-1 leading-relaxed">
								{report.installed ? (
									<p className="text-pretty">
										{report.replaced ? 'Updated' : 'Installed'} <span className="font-medium">{report.installed}</span>{' '}
										from {report.fileName}.
									</p>
								) : (
									<>
										<p className="font-medium text-pretty">Couldn’t install {report.fileName}:</p>
										<ul className="mt-1 flex flex-col gap-0.5">
											{report.problems.slice(0, 6).map((problem) => (
												<li key={`${problem.line}:${problem.message}`} className="text-pretty">
													<span className="text-fg-muted tabular-nums">Line {problem.line}:</span> {problem.message}
												</li>
											))}
										</ul>
									</>
								)}
							</div>
						</div>
					))}
				</div>
			) : null}

			<ul className="max-h-[46vh] overflow-y-auto border-y border-line">
				{kits.list.map((entry) => (
					<li
						key={`${entry.builtIn ? 'built-in' : 'installed'}:${entry.id}`}
						className="border-b border-line last:border-b-0"
					>
						{removing === entry.id && !entry.builtIn ? (
							<div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
								<p className="min-w-0 flex-1 text-[13px] text-pretty">
									Remove <span className="font-medium">{entry.name}</span>? Download it first if you’ll want it again.
								</p>
								<div className="flex shrink-0 gap-2">
									<button
										type="button"
										className="button button-ghost"
										// The trash button that opened this row is gone; keep focus here, on the safe choice.
										ref={(button) => button?.focus()}
										onClick={() => setRemoving(null)}
									>
										Cancel
									</button>
									<button
										type="button"
										className="button button-danger"
										onClick={() => {
											void kits.remove(entry.id).then((error) => {
												setOperationError(error);
												if (!error) setRemoving(null);
											});
										}}
									>
										Remove
									</button>
								</div>
							</div>
						) : (
							<div className="flex items-start gap-1">
								<div className="min-w-0 flex-1">
									<Switch
										label={entry.name}
										description={componentSummary(entry, entry.builtIn && replacedIds.has(entry.id))}
										checked={entry.enabled}
										onChange={(enabled) => void kits.setEnabled(entry, enabled).then(setOperationError)}
									/>
								</div>
								<div className="flex shrink-0 items-center gap-0.5 pt-2">
									<button
										type="button"
										className="icon-button"
										aria-label={`Edit a copy of ${entry.name}`}
										title="Edit a copy"
										onClick={() => onEditKit(entry)}
									>
										<Pencil className="size-3.5" aria-hidden />
									</button>
									<button
										type="button"
										className="icon-button"
										aria-label={`Download ${entry.name}`}
										title="Download"
										onClick={() => downloadText(`${entry.id}.kit.md`, entry.source)}
									>
										<Download className="size-3.5" aria-hidden />
									</button>
									{entry.builtIn ? null : (
										<button
											type="button"
											className="icon-button"
											aria-label={`Remove ${entry.name}`}
											title="Remove"
											onClick={() => setRemoving(entry.id)}
										>
											<Trash2 className="size-3.5" aria-hidden />
										</button>
									)}
								</div>
							</div>
						)}
					</li>
				))}
			</ul>
			{kits.list.length === 1 ? (
				<p className="pt-3 text-[12px] text-fg-muted text-pretty">
					No kits of your own yet. <span className="font-medium">New kit</span> opens a starter with three example
					components you can change.
				</p>
			) : null}
		</Dialog>
	);
}
