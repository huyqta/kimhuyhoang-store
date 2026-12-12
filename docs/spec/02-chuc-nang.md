# 02 – Chức năng (F1–F8)

## F1. Quản lý hàng hoá

- Thêm, sửa, ngừng kinh doanh hàng hoá (không xoá cứng nếu hàng đã có giao dịch – R10).
- Thông tin: mã hàng (tự sinh hoặc nhập tay), mã vạch (không trùng), tên, nhóm hàng, đơn vị tính, giá bán, giá vốn, tồn tối thiểu, ảnh, ghi chú.
- Nhóm hàng lồng nhiều cấp, dùng chung toàn chuỗi; Admin thêm, sửa, xoá, User chỉ xem. Không trùng tên trong cùng nhóm cha (không phân biệt hoa thường, có phân biệt dấu). Chỉ xoá được nhóm không có nhóm con và không có hàng.
- Chỉ Admin thêm, sửa, ngừng, xoá hàng; User chỉ xem. Xoá hẳn chỉ được khi hàng chưa có giao dịch.
- Mã hàng gõ tay dùng `A-Z 0-9 . _ -`, tối đa 32 ký tự, sửa được; để trống khi thêm thì tự sinh `SP000001`, `SP000002`… Dạng `SP` kèm chữ số dành cho mã tự sinh: không gõ tay được khi thêm, nhập Excel hay sửa (hàng đang mang mã dạng này vẫn giữ được). Mã tự sinh đếm tiếp số `SP` lớn nhất từng dùng, nên xoá hàng hoặc đổi mã không làm mã cũ được cấp lại.
- Giá vốn chỉ nhập khi thêm hàng; sau đó chỉ phiếu nhập làm thay đổi (R6).
- Mỗi hàng tối đa một ảnh, Admin chọn hoặc gỡ khi sửa hàng; trình duyệt thu nhỏ còn cạnh dài tối đa 800 px trước khi gửi. Người đã đăng nhập mới xem được ảnh.
- Tìm theo mã, tên, mã vạch bằng FTS5 trên cột tên đã bỏ dấu (gõ "ca phe" ra "cà phê"), khớp từ đầu mỗi từ; lọc theo nhóm (gồm cả nhóm con), trạng thái, sắp hết hàng.
- Hàng sắp hết khi tồn thấp hơn tồn tối thiểu: User tính tổng tồn các kho của cửa hàng đang làm việc, Admin tính mọi kho.
- Nhập danh mục hàng loạt từ file Excel theo mẫu.
  - Chỉ Admin. Chỉ thêm hàng mới: dòng trùng mã hàng hoặc mã vạch đã có bị bỏ qua, không cập nhật hàng cũ. Để trống mã thì tự sinh.
  - Cột bắt buộc: tên, đơn vị tính. Nhóm hàng ghi theo đường dẫn `Cha > Con`; cấp nào chưa có thì tự tạo khi nhập (so tên không phân biệt hoa thường, có phân biệt dấu), màn xem trước liệt kê các nhóm sẽ tạo. Dấu `>` trong cột này luôn là dấu phân cấp. Nhóm được tạo trước khi ghi hàng và được giữ lại kể cả khi hàng của nó không nhập được; thừa thì Admin xoá tay.
  - Lỗi báo theo số dòng trước khi ghi; các dòng hợp lệ vẫn nhập được. Tối đa 5.000 dòng mỗi file.
  - Gửi theo lô 200 dòng, mỗi lô một batch. Mất mạng giữa chừng thì các lô đã ghi được giữ, gửi lại không tạo hàng trùng.

## F2. Quản lý cửa hàng và kho

- Cửa hàng: thêm, sửa, ngừng hoạt động (tên, địa chỉ, số điện thoại, thông tin in trên hoá đơn).
- Kho: thêm, sửa, ngừng sử dụng; mỗi kho thuộc một cửa hàng, hoặc là kho tổng (`store_id = NULL`).
- Mỗi cửa hàng có đúng một kho bán hàng mặc định; hoá đơn của cửa hàng trừ tồn ở kho này. Tạo cửa hàng là tạo luôn kho này; đổi được sang kho khác đang dùng của cùng cửa hàng.
- Chỉ Admin quản lý cửa hàng và kho; không xoá, chỉ ngừng và mở lại. Mã cửa hàng 2–10 ký tự `A-Z 0-9`, không trùng, không đổi sau khi tạo (đi vào số chứng từ – R8). Kho không chuyển sang cửa hàng khác hay thành kho tổng.
- Không ngừng được kho mặc định hoặc kho còn tồn khác 0; không ngừng được cửa hàng có kho còn tồn. Ngừng cửa hàng giữ nguyên trạng thái các kho của nó.
- Gán User vào một hoặc nhiều cửa hàng; User chỉ thấy dữ liệu của cửa hàng được gán, Admin thấy tất cả.
- Tài khoản: Admin tạo, sửa (họ tên, vai trò, cửa hàng), khoá, mở khoá, đặt lại mật khẩu; không xoá. Tên đăng nhập 3–32 ký tự `a-z 0-9 . _ -`, không đổi sau khi tạo. Admin không tự khoá, tự đổi vai trò, tự đặt lại mật khẩu của mình nên hệ thống luôn còn một Admin.
- Mật khẩu mới tối thiểu 8 ký tự. Ai đã vào được ứng dụng đều tự đổi được mật khẩu của mình (cần mật khẩu hiện tại; sai quá 5 lần trong 15 phút thì chặn tạm). Đổi hoặc đặt lại mật khẩu thì mọi phiên của tài khoản bị đăng xuất.
- Giá bán riêng theo cửa hàng (tuỳ chọn); không đặt thì dùng giá bán chung. Chỉ Admin đặt và bỏ giá riêng; giá riêng 0đ là một giá hợp lệ, bỏ giá riêng thì quay về giá chung. Danh sách hàng hiện giá của cửa hàng đang làm việc (Admin thấy thêm giá chung khi hai giá khác nhau).

## F3. Nhập kho

- Phiếu nhập: kho nhận, nhà cung cấp (nhập tự do), ngày, danh sách hàng với số lượng và đơn giá nhập, ghi chú.
- Trạng thái: **Nháp** (chưa ảnh hưởng tồn) và **Hoàn thành** (cộng tồn, cập nhật giá vốn – R6).
- Lý do nhập: mua hàng, khách trả hàng, kiểm kê thừa, nhập tồn đầu kỳ.
- Chỉ Admin tạo phiếu nhập.
- Nhập tồn đầu kỳ hàng loạt từ file Excel (mã hàng, kho, số lượng, giá vốn; tối đa 2000 dòng): mỗi kho thành một hoặc nhiều phiếu "tồn đầu kỳ" hoàn thành.
- Mỗi hàng chỉ khai tồn đầu kỳ một lần cho mỗi kho, kể cả qua nhiều file, phiếu lập tay hay API: phiếu có hàng đã khai bị từ chối cả phiếu, các phiếu khác của file vẫn nhập. Huỷ phiếu cũ thì khai lại được; giá vốn không tự quay về (R5).

## F4. Xuất kho (không phải bán)

- Phiếu xuất: kho xuất, lý do (huỷ hàng hỏng, dùng nội bộ, trả nhà cung cấp, kiểm kê thiếu), danh sách hàng và số lượng.
- Chuyển kho: một phiếu trừ kho A và cộng kho B cùng lúc (R7).
- Chỉ Admin tạo phiếu xuất / chuyển kho.

## F5. Bán hàng

- Người dùng màn hình này là nhân viên bán hàng: họ bán trực tiếp cho khách rồi nhập đơn vào hệ thống, ngay lúc đó hoặc sau.
- Chọn cửa hàng đang làm việc (nếu được gán nhiều cửa hàng); quét mã vạch hoặc gõ tên để thêm hàng; sửa số lượng; giảm giá theo dòng hoặc cả đơn (bằng số tiền).
- Giá bán không cố định: giá của cửa hàng được điền sẵn, nhân viên sửa theo giá thực bán.
- Chọn được ngày bán: mặc định hôm nay, lùi tối đa 30 ngày, không chọn ngày sau hôm nay. Tồn và công nợ vẫn ghi sổ theo thời điểm nhập.
- Khi mở màn hình, trình duyệt tải một lần danh mục hàng đang kinh doanh kèm giá của cửa hàng (và làm mới định kỳ). Tìm và quét mã chạy trên trình duyệt, không gọi API mỗi lần gõ phím. Tồn vẫn được kiểm tra lại khi lưu (R3).
- Hiện tồn hiện tại ở kho bán hàng cạnh mỗi dòng; cảnh báo nếu bán vượt tồn.
- Thanh toán: tiền mặt, chuyển khoản, hoặc trả một phần; phần thiếu ghi nợ cho khách. Tính tiền thừa trả khách.
  - Để trống ô "Tiền khách đưa" nghĩa là khách trả đủ phần còn lại sau chuyển khoản; muốn ghi nợ thì nhập số tiền khách đưa (hoặc 0).
- Ghi nợ bắt buộc chọn khách hàng có tên và số điện thoại; không ghi nợ cho "Khách lẻ". Vượt hạn mức nợ: chỉ Admin được cho vượt (Admin nhập đơn và xác nhận, có ghi `audit_logs`).
- Mỗi giỏ hàng có sẵn mã hoá đơn (UUID v7) sinh trên trình duyệt; bấm Thanh toán hai lần hoặc mạng gửi lại cũng chỉ tạo một hoá đơn (R13).
  - Gửi mà không biết đã lưu hay chưa (mất mạng, lỗi máy chủ) thì khoá giỏ, chỉ cho gửi lại đúng đơn đó.
- Lưu hoá đơn → tự trừ tồn ngay, cộng công nợ nếu có; in hoá đơn khổ K80 hoặc A5, hiện nợ cũ và nợ mới.
  - Nợ cũ và nợ mới là số tại thời điểm lập hoá đơn, nên in lại sau khi khách trả nợ vẫn ra như bản đầu. Hoá đơn đã huỷ in ra có ghi rõ đã huỷ.
  - User in được hoá đơn của mình ở cửa hàng đang làm việc; Admin in được mọi hoá đơn.
- Trả hàng: phiếu trả gắn với hoá đơn gốc, cộng lại tồn; nếu hoá đơn gốc còn nợ thì trừ vào nợ trước, sau đó mới hoàn tiền.
  - Lập từ chi tiết hoá đơn trong Lịch sử bán hàng, ở cửa hàng đang làm việc; User chỉ trả được hoá đơn do mình nhập, Admin trả được mọi hoá đơn. Không giới hạn thời hạn trả.
  - Trả được nhiều lần, mỗi hàng không quá số đã mua trừ số đã trả. Giảm giá dòng và giảm giá cả đơn chia theo tỷ lệ; trả hết hoá đơn thì tổng tiền hoàn đúng bằng tổng hoá đơn.
  - Phần trừ nợ không quá phần còn nợ của hoá đơn đó và không quá dư nợ hiện tại của khách; còn lại hoàn bằng tiền mặt hoặc chuyển khoản.
  - Hàng trả nhập vào kho bán hàng hiện tại của cửa hàng; giá vốn bình quân không đổi.
  - Chỉ Admin huỷ được phiếu trả, bắt buộc ghi lý do: hàng bị trừ lại khỏi kho đã nhận, phần đã trừ nợ được ghi nợ lại (kể cả khi vượt hạn mức). Hàng trả về đã bán tiếp làm tồn âm thì không huỷ được, trừ khi kho cho phép tồn âm (R3).
  - Hoá đơn còn phiếu trả chưa huỷ thì không huỷ được. Chưa in được phiếu trả.

## F6. Lịch sử

- **Lịch sử bán hàng**: danh sách hoá đơn, lọc theo ngày, nhân viên, khách, trạng thái; xem chi tiết, in lại, huỷ (chỉ Admin). User chỉ thấy hoá đơn của mình.
  - Danh sách là hoá đơn của cửa hàng đang làm việc; xem cửa hàng khác bằng cách đổi cửa hàng.
  - Lọc và sắp xếp theo **ngày bán**, không theo ngày nhập vào hệ thống; mặc định là tháng này.
  - Mỗi hoá đơn hiện tiền hàng trả (tổng các phiếu trả chưa huỷ) và nhãn "Trả một phần" / "Trả hết hàng" xét theo số lượng, kể cả trong file Excel. Danh sách lọc theo ngày bán còn báo cáo trừ hàng trả theo ngày lập phiếu trả, nên hai nơi không nhất thiết khớp theo kỳ.
- **Lịch sử nhập / xuất**: danh sách phiếu, lọc theo ngày, kho, loại phiếu.
- **Thẻ kho**: chọn một mặt hàng + kho, xem từng dòng biến động theo thời gian (chứng từ, số lượng vào/ra, tồn sau giao dịch).

## F7. Tồn kho và báo cáo

- Bảng tồn hiện tại theo kho: số lượng, giá vốn, giá trị tồn (User không thấy giá vốn và giá trị tồn).
  - Mọi người đã đăng nhập xem được. User chỉ thấy các kho của cửa hàng đang làm việc (không gồm kho tổng); Admin thấy mọi kho và lọc được theo cửa hàng.
  - Lọc theo kho và nhóm hàng (gồm cả nhóm con). Chỉ liệt kê dòng có tồn khác 0, gồm cả hàng ngừng kinh doanh.
  - Giá trị tồn = số lượng × giá vốn hiện tại, làm tròn về đồng ở từng dòng; tổng là cộng các dòng.
- Báo cáo xuất – nhập – tồn theo kỳ: tồn đầu kỳ, tổng nhập, tổng xuất, tồn cuối kỳ cho từng mặt hàng.
  - Chỉ Admin. Kỳ là ngày giờ Việt Nam, tính cả hai đầu; lọc được theo cửa hàng, kho và nhóm hàng.
  - Số liệu cộng trên các kho đang lọc, lấy thẳng từ sổ kho: chuyển kho giữa hai kho cùng trong phạm vi tính cả xuất lẫn nhập, bút toán đảo của chứng từ huỷ cũng vậy.
  - Chỉ liệt kê hàng có tồn đầu kỳ khác 0 hoặc có phát sinh trong kỳ, gồm cả hàng ngừng kinh doanh.
- Báo cáo bán hàng: doanh thu, giá vốn, lãi gộp theo ngày / tháng / cửa hàng; top hàng bán chạy.
  - Chỉ Admin. Kỳ là ngày giờ Việt Nam, tính cả hai đầu, tối đa 366 ngày; lọc được theo cửa hàng.
  - Doanh thu = tổng hoá đơn bán (theo ngày bán) − tổng phiếu trả (theo ngày lập phiếu), nên một ngày có thể âm. Chỉ tính chứng từ chưa huỷ.
  - Giá vốn lấy giá lưu trên từng dòng hoá đơn (R6), làm tròn về đồng ở từng dòng, đã trừ phần hàng trả. Lãi gộp = doanh thu − giá vốn.
  - Top 20 hàng bán chạy xếp theo tiền hàng (đã trừ hàng trả và giảm giá dòng, chưa trừ giảm giá cả đơn), kèm số lượng; hàng bị trả hết hoặc trả nhiều hơn bán trong kỳ không được liệt kê.
- Báo cáo công nợ: nợ phải thu theo cửa hàng và tuổi nợ; nợ phát sinh và thu nợ trong kỳ.
  - Chỉ Admin. Lọc được theo cửa hàng.
  - Tổng nợ phải thu bằng tổng dư nợ của mọi khách (R11). Nợ không gắn hoá đơn (điều chỉnh) hiện riêng, không có tuổi và cửa hàng; lọc một cửa hàng thì chỉ tính hoá đơn còn nợ ở đó.
  - Tuổi nợ (0–30, 31–60, trên 60 ngày) tính theo từng hoá đơn, đếm ngày theo giờ Việt Nam từ ngày bán. Vì vậy số theo tuổi khác danh sách khách đang nợ, nơi cả khách được xếp theo hoá đơn cũ nhất.
  - Biến động trong kỳ lấy từ sổ công nợ, theo ngày ghi sổ và cửa hàng ghi bút toán (thu nợ: cửa hàng thu tiền): phát sinh nợ, thu nợ, trả hàng trừ nợ, điều chỉnh. Huỷ chứng từ trừ vào đúng cột đó, ở kỳ diễn ra việc huỷ (R5). Kỳ tối đa 366 ngày.
- Danh sách hàng dưới mức tồn tối thiểu: hàng đang kinh doanh có tổng tồn của các kho đang lọc thấp hơn tồn tối thiểu.
- Xuất các báo cáo ra Excel (tạo file trên trình duyệt).
- Màn Tổng quan: số liệu hôm nay (giờ Việt Nam).
  - Doanh thu và số hoá đơn: hoá đơn bán chưa huỷ có ngày bán hôm nay ở cửa hàng đang làm việc; User chỉ tính hoá đơn của mình – khớp với Lịch sử bán hàng.
  - Nút gạt "Trừ tiền hàng trả" đổi giữa tổng bán (mặc định) và doanh thu đã trừ các phiếu trả chưa huỷ lập hôm nay (có thể âm); trình duyệt nhớ lựa chọn. Với User, phiếu trả tính theo người nhập hoá đơn gốc.
  - Tổng nợ phải thu: dư nợ của mọi khách, toàn chuỗi (R11).
  - Hàng sắp hết: số mặt hàng và 5 dòng đầu; User tính kho của cửa hàng đang làm việc, Admin tính mọi kho.
  - Admin xem thêm doanh thu, hàng trả và số hoá đơn hôm nay của từng cửa hàng đang hoạt động.

## F8. Công nợ khách hàng

- Danh mục khách hàng: mã, tên, số điện thoại (không trùng), địa chỉ, nhóm khách, hạn mức nợ, ghi chú; dùng chung cho tất cả cửa hàng.
  - Mã tự sinh `KH000001`, `KH000002`…; mã của khách đã xoá không được cấp lại. Số điện thoại không bắt buộc, gồm 8–15 chữ số; khoảng trắng, dấu chấm, gạch nối được bỏ và `+84` đổi thành `0` trước khi lưu.
  - Mọi người đã đăng nhập thêm và sửa được thông tin khách. Chỉ Admin đặt hạn mức nợ và xoá khách; chỉ xoá được khách chưa có giao dịch.
  - Khách mới nhận hạn mức nợ mặc định trong Cài đặt (ban đầu 0đ), trừ khi Admin nhập hạn mức riêng. Đổi mặc định không ảnh hưởng khách đã có.
  - Tìm theo tên (không cần dấu), một phần số điện thoại, hoặc đúng mã khách. Thêm nhanh được ngay trên màn hình bán.
- Ghi nợ phát sinh tự động từ hoá đơn bán thiếu tiền.
- Phiếu thu nợ: chọn khách, số tiền, hình thức (tiền mặt / chuyển khoản), cửa hàng thu; tự phân bổ vào các hoá đơn nợ cũ nhất trước, hoặc chọn hoá đơn cụ thể. Không thu vượt dư nợ.
  - Mọi người đã đăng nhập lập được; cửa hàng thu là cửa hàng đang làm việc. In phiếu thu khổ K80 hoặc A5, hiện nợ cũ và nợ mới tại thời điểm thu. User in được phiếu của mình ở cửa hàng đang làm việc; Admin in được mọi phiếu.
  - Chọn hoá đơn cụ thể (chọn trong tối đa 100 hoá đơn nợ cũ nhất) thì số tiền không được vượt phần còn nợ của các hoá đơn đó. Khi tự phân bổ, phần nợ không thuộc hoá đơn nào (nợ điều chỉnh) vẫn thu được.
  - Hoá đơn đã được thu nợ (một phần hoặc toàn bộ) thì không huỷ được.
- Sổ công nợ từng khách: từng dòng phát sinh nợ, thu nợ, điều chỉnh, kèm dư nợ sau mỗi dòng.
  - Mọi người đã đăng nhập xem được, gồm bút toán của mọi cửa hàng (R11); mới nhất trước.
- Danh sách khách đang nợ, lọc theo cửa hàng, số tiền, tuổi nợ (0–30, 31–60, trên 60 ngày).
  - Tuổi nợ tính theo hoá đơn cũ nhất còn nợ, đếm ngày theo giờ Việt Nam từ ngày bán.
  - Lọc theo cửa hàng: khách còn hoá đơn chưa trả ở cửa hàng đó; số tiền và tuổi nợ tính theo các hoá đơn ấy, kèm cột tổng nợ.
  - Nợ không gắn hoá đơn nào (nợ điều chỉnh) nằm trong tổng nợ nhưng không có tuổi và không thuộc cửa hàng nào.
- Nhắc nợ qua Zalo, gửi tay, từ danh sách khách đang nợ. Mọi người đã đăng nhập dùng được.
  - Tin soạn sẵn gồm tên khách, cửa hàng đang làm việc, ngày nhắc và tổng dư nợ (R11), kể cả khi đang lọc một cửa hàng; sửa được trước khi gửi.
  - App sao chép tin và mở khung chat Zalo theo số điện thoại; người dùng tự dán và gửi. Khách không có số thì không nhắc được.
  - App không tự gửi và không lưu lịch sử nhắc nợ.
- Phiếu điều chỉnh công nợ (xoá nợ, sửa sai) chỉ Admin được tạo, bắt buộc ghi lý do.
  - Chọn giảm nợ hoặc tăng nợ và nhập số tiền. Giảm không được vượt dư nợ; tăng được vượt hạn mức. Ghi tại cửa hàng đang làm việc, ghi `audit_logs`.
  - Tăng nợ không gắn hoá đơn nào. Giảm nợ trừ vào phần nợ không gắn hoá đơn trước, phần còn lại trừ vào các hoá đơn nợ cũ nhất trước; nhờ vậy lập phiếu giảm để sửa một phiếu tăng nhầm không đụng tới hoá đơn.
  - Hoá đơn đã được điều chỉnh giảm (một phần hoặc toàn bộ) thì không huỷ được.
  - Phiếu đã lưu không sửa, không huỷ; nhập sai thì lập phiếu ngược lại để sửa dư nợ. Phiếu tăng không gỡ phần một phiếu giảm đã trừ vào hoá đơn: hoá đơn đó vẫn coi là đã trừ và không huỷ được.
  - Sổ công nợ hiện lý do ở dòng điều chỉnh.
