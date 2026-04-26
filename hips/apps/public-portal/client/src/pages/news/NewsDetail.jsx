import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import Card from "../../components/Card.jsx";
import { publicApi } from "../../api/publicApi.js";

export default function NewsDetail() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await publicApi.getNewsBySlug(slug);
        setPost(res.item || res);
      } catch (e) {
        setErr(e.message || "Không tải được bài viết");
      }
    })();
  }, [slug]);

  if (err) return <Card title="Lỗi"><div style={{ color: "#b00" }}>{err}</div><div style={{ marginTop: 10 }}><Link className="btn" to="/news">Quay lại</Link></div></Card>;
  if (!post) return <Card title="Đang tải..."><div className="muted">Vui lòng đợi</div></Card>;

  return (
    <Card
      title={post.title}
      subtitle={post.publishedAt ? new Date(post.publishedAt).toLocaleString() : ""}
      actions={[
        <Link key="b" className="btn" to="/news">← Danh sách tin</Link>,
      ]}
    >
      <div className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        {post.tags?.length ? `Tags: ${post.tags.join(", ")}` : "—"}
      </div>
      <div
        style={{ lineHeight: 1.7 }}
        dangerouslySetInnerHTML={{ __html: post.contentHtml || "<p>(Không có nội dung)</p>" }}
      />
    </Card>
  );
}
