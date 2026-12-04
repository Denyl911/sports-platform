import * as React from "react";
import { cn } from "../../lib/utils";

export interface InputProps
	extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
	({ className, type, ...props }, ref) => {
		return (
			<input
				type={type}
				ref={ref}
				className={cn(
					"flex h-10 w-full rounded-xl border border-border bg-[color-mix(in_oklab,var(--card)_88%,white_12%)] px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-[border-color,box-shadow,background-color] focus:border-[color-mix(in_oklab,var(--primary)_58%,var(--border))] focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_24%,transparent)] disabled:cursor-not-allowed disabled:opacity-50",
					className,
				)}
				{...props}
			/>
		);
	},
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
	HTMLTextAreaElement,
	React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
	return (
		<textarea
			ref={ref}
			className={cn(
				"flex min-h-28 w-full rounded-xl border border-border bg-[color-mix(in_oklab,var(--card)_88%,white_12%)] px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-[border-color,box-shadow] focus:border-[color-mix(in_oklab,var(--primary)_58%,var(--border))] focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_24%,transparent)] disabled:cursor-not-allowed disabled:opacity-50",
				className,
			)}
			{...props}
		/>
	);
});
Textarea.displayName = "Textarea";

export const Label = React.forwardRef<
	HTMLLabelElement,
	React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
	// biome-ignore lint/a11y/noLabelWithoutControl: controlled by the input control
	<label
		ref={ref}
		className={cn(
			"text-sm font-semibold leading-none text-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
			className,
		)}
		{...props}
	/>
));
Label.displayName = "Label";

export const Select = React.forwardRef<
	HTMLSelectElement,
	React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
	<select
		ref={ref}
		className={cn(
			"flex h-10 w-full rounded-xl border border-border bg-[color-mix(in_oklab,var(--card)_88%,white_12%)] px-3 py-2 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus:border-[color-mix(in_oklab,var(--primary)_58%,var(--border))] focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_24%,transparent)] disabled:cursor-not-allowed disabled:opacity-50",
			className,
		)}
		{...props}
	>
		{children}
	</select>
));
Select.displayName = "Select";
