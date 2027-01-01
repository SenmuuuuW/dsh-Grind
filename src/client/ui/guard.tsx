/**
 * 画面出错时只坏出错的那一块。
 *
 * DSH 也有兜底，但它兜的是整个插件：一处画的时候出错，DSH-Grind 就整页空白，重开 DSH 才回来。
 * 白板上的图是导师现写的，坏一张不能连着整门课都打不开。
 */
import type { ReactNode } from 'react'
import { Component } from 'react'

interface GuardProps {
  /** 换成别的内容了就再画一次。 */
  readonly of?: string | number | undefined
  readonly instead: (retry: () => void) => ReactNode
  readonly children: ReactNode
}

export class Guard extends Component<GuardProps, { readonly broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError(): { broken: boolean } { return { broken: true } }
  override componentDidCatch(error: unknown): void { console.error('DSH-Grind: this part could not be drawn', error) }
  override componentDidUpdate(before: GuardProps): void { if (this.state.broken && before.of !== this.props.of) this.setState({ broken: false }) }
  override render(): ReactNode { return this.state.broken ? this.props.instead(() => this.setState({ broken: false })) : this.props.children }
}
