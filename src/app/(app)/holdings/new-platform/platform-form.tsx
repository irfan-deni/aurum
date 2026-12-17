"use client";

import { Field, Form } from "@/components/form";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { PLATFORM_LABELS, PLATFORMS } from "@/lib/wealth/options";
import { addPlatform } from "../actions";

export function PlatformForm() {
  return (
    <Form action={addPlatform} submitLabel="Add platform">
      {(errors) => (
        <>
          <Field name="platform" label="Platform" error={errors.platform}>
            {(control) => (
              <NativeSelect {...control} defaultValue="">
                <NativeSelectOption value="" disabled>
                  Choose
                </NativeSelectOption>
                {PLATFORMS.map((platform) => (
                  <NativeSelectOption key={platform} value={platform}>
                    {PLATFORM_LABELS[platform]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field
            name="name"
            label="Name"
            hint="Anything you will recognise, such as Maybank savings. Aurum never asks for a platform's password."
            error={errors.name}
          >
            {(control) => (
              <Input {...control} maxLength={80} autoComplete="off" />
            )}
          </Field>
        </>
      )}
    </Form>
  );
}
