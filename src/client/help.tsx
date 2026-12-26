/**
 * Help page: capabilities, workflow, safety boundary, and skill name.
 *
 * @module @muyangplus/algohone/client/help
 */
import type { ReactElement } from 'react'

import { PACKAGE_LABELS } from '../api/contract.js'
import type { WorkbenchState } from '../api/contract.js'

/** Help tab: capabilities, workflow, safety boundary, skill name. */
export function HelpTab(props: { readonly state: WorkbenchState; readonly onGuide: () => void }): ReactElement {
  return (
    <div className="aho-stack aho-columns">
      <section className="aho-card">
        <h2 className="aho-card-title">引导</h2>
        <p className="aho-text">检查这台电脑的环境，与内置标准环境比对速度，再看接下来可以做什么。重新引导不会改变已有的设置。</p>
        <div className="aho-row"><button type="button" className="aho-btn primary" onClick={props.onGuide}>重新引导</button></div>
      </section>
      <section className="aho-card">
        <h2 className="aho-card-title">这个面板能做什么</h2>
        <ul className="aho-list">
          <li>检查题目包结构：题面、题解、std、数据、spec.json 是否齐全</li>
          <li>构建 {Object.values(PACKAGE_LABELS).join('、')} 的题目包</li>
          <li>本地评测 std 代码，查看命令输出、退出码与耗时</li>
          <li>一键验题：运行标程、暴力与全部错解，查看每份解法在哪些测试点上没有通过</li>
          <li>校验测试数据的格式与范围，用随机小数据对拍并保存反例</li>
          <li>原题查重前检查文字是否脱敏，由你确认后自己提交；体检本机的编译环境</li>
          <li>用 git 保存题目的版本，查看改动、退回旧版本并推送到远程仓库</li>
          <li>用模板预设决定新题与比赛的计分、模板、封面和说明，管理知识点与难度等级</li>
          <li>管理 OJ 连接与比赛方案，检查登录并发布题目，在 Hydro 与 HOJ 上创建比赛</li>
        </ul>
      </section>
      <section className="aho-card">
        <h2 className="aho-card-title">推荐工作流</h2>
        <ol className="aho-steps">
          <li><strong>编写</strong>：补齐题面、标程、样例与题解，可以发送给 agent，或复制提示词</li>
          <li><strong>数据</strong>：生成并校验测试数据，与暴力对拍</li>
          <li><strong>验题</strong>：运行全部解法，确认数据强度与时限</li>
          <li><strong>发布</strong>：先预演核对，再确认发布，会自动打包；其他 OJ 导出题目包后自己上传</li>
          <li><strong>更新</strong>：发布之后又有改动时，核对线上题目的差异再更新</li>
        </ol>
      </section>
      <section className="aho-card">
        <h2 className="aho-card-title">安全边界</h2>
        <p className="aho-text">
          面板只向宿主发送结构化参数，由宿主在工作台根目录内执行固定工具链；
          密码只用来登录，不写入工作台的文件；登录状态由凭据服务保存或只留在内存中。
          发布前必须预演，题目默认对选手隐藏。
        </p>
      </section>
      <section className="aho-card">
        <h2 className="aho-card-title">技能</h2>
        <p className="aho-text">
          在对话中提及技能名 <code className="aho-code">algohone</code>，
          Agent 会按出题流程执行。在「环境」页可以把技能与 MCP 服务接入各个 agent。
        </p>
        <dl className="aho-kv">
          <dt>根目录</dt>
          <dd><code className="aho-code">{props.state.root === '' ? '（未配置）' : props.state.root}</code></dd>
          <dt>插件版本</dt>
          <dd>v{props.state.version}</dd>
        </dl>
      </section>
    </div>
  )
}
