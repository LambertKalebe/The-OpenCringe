export function clearShared(): void {}

export async function shareText(name: string, content: string, mimeType: string): Promise<void> {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: mimeType }));
  link.download = name;
  link.click();
}

export const pickText = async (): Promise<string | null> => null;
