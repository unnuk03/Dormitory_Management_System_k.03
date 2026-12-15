using Dormitory.Domain.Students;

namespace Dormitory.Domain.Faculties;

/// <summary>
/// Факультет / учебное подразделение (таблица faculties, редакция 2.7).
/// </summary>
public class Faculty
{
    private readonly List<Student> _students = [];

    protected Faculty()
    {
    }

    public Faculty(string code, string name, bool isActive = true)
    {
        Code = RequireText(code, nameof(code));
        Name = RequireText(name, nameof(name));
        IsActive = isActive;
    }

    public int Id { get; private set; }

    public string Code { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public bool IsActive { get; private set; } = true;

    public IReadOnlyCollection<Student> Students => _students.AsReadOnly();

    public void UpdateDetails(string code, string name)
    {
        Code = RequireText(code, nameof(code));
        Name = RequireText(name, nameof(name));
    }

    public void Activate() => IsActive = true;

    public void Deactivate() => IsActive = false;

    private static string RequireText(string value, string paramName)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException("Значение не может быть пустым.", paramName);
        }

        return value.Trim();
    }
}
