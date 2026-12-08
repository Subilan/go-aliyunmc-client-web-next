import { ArrowLeftIcon } from "lucide-react";

/** 「返回玩家中心」的文案与前缀箭头，两个皮肤共用，避免各自漂移。 */
export function BackToCenterContent(props: { iconClassName?: string }) {
  return (
    <>
      <ArrowLeftIcon className={props.iconClassName} />
      返回玩家中心
    </>
  );
}
