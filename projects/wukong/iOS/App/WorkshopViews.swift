import SwiftUI

struct TopicRow: View {
  let t: Topic
  var products: [Product] = []
  var body: some View {
    let project = t.product == 3
    HStack(alignment: .top, spacing: 14) {
      if !project {
        AppMark(i:t.product,product:products.indices.contains(t.product) ? products[t.product] : nil)
      }
      VStack(alignment:.leading,spacing:6) {
        Text(project ? t.stage : names[t.product] + " · " + t.stage)
          .font(.caption.weight(.medium)).foregroundStyle(project ? Color.accentColor : Color.secondary)
        Text(t.title).font(project ? .title2.bold() : .headline)
        if !t.detail.isEmpty { Text(t.detail).font(.subheadline).foregroundStyle(.secondary).lineSpacing(3) }
      }.frame(maxWidth:.infinity,alignment:.leading).fixedSize(horizontal:false,vertical:true)
    }.padding(project ? 20 : 0)
      .background { if project { RoundedRectangle(cornerRadius:20).fill(Color(uiColor:.secondarySystemBackground)) } }
  }
}
struct ProgressInbox: View {
  let store: Store
  @State private var email = ""
  @State private var editing = false
  @State private var saving = false
  func subscribe(_ address: String) {
    saving = true
    Task {
      defer { saving = false }
      do {
        _ = try await store.workshop("subscribe", ["email": address])
        await store.syncBoard()
        editing = false
      } catch { store.error = "请检查邮箱和连接后重试" }
    }
  }
  var body: some View {
    ForEach(store.board.notices) { n in
      if n.product < 3 {
        NavigationLink(value: Page.product(n.product)) { Text(n.title) }
      } else {
        Text(n.title)
      }
    }
    DisclosureGroup(store.board.email.isEmpty ? "邮件提醒" : "邮件提醒 · 已订阅", isExpanded: $editing) {
      TextField("订阅邮箱", text: $email).keyboardType(.emailAddress).textInputAutocapitalization(
        .never)
      Text("订阅预约、反馈和产品进展。邮件需运营开启发送。").font(.footnote)
      Button("订阅") { subscribe(email) }.disabled(email.isEmpty)
      if !store.board.email.isEmpty { Button("取消订阅", role: .destructive) { subscribe("") } }
    }.buttonStyle(.borderless).disabled(saving).onChange(of: editing) { _, v in
      if v { email = store.board.email }
    }
  }
}
