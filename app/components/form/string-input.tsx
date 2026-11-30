import { FieldError, Input, Label, TextField } from '@heroui/react';
import { Controller, type ControllerProps } from 'react-hook-form';

export default function StringInput(props: {
	control: any;
	maxlength?: number;
	minlength?: number;
	required?: boolean;
	type?: 'text' | 'password';
	label: string;
	name: string;
	placeholder?: string;
	autoComplete?: string;
	rules?: ControllerProps['rules'];
}) {
	return (
		<Controller
			name={props.name}
			control={props.control}
			rules={{
				required: props.required && {
					value: true,
					message: '此项必填'
				},
				maxLength: props.maxlength && {
					value: props.maxlength,
					message: `最大长度为 ${props.maxlength} 字符`
				},
				minLength: props.minlength && {
					value: props.minlength,
					message: `最小长度为 ${props.minlength} 字符`
				},
				...props.rules
			}}
			defaultValue={''}
			render={({ field, fieldState }) => (
				<TextField
					name={props.name}
					type={props.type ?? 'text'}
					isRequired={props.required}
					isInvalid={!!fieldState.error}
					value={field.value ?? ''}
					onChange={field.onChange}
					onBlur={field.onBlur}
					maxLength={props.maxlength}
					minLength={props.minlength}
					fullWidth
				>
					<Label>{props.label}</Label>
					<Input
						autoComplete={props.autoComplete ?? 'off'}
						placeholder={props.placeholder}
					/>
					<FieldError>{fieldState.error?.message}</FieldError>
				</TextField>
			)}
		/>
	);
}